/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Package 2A.3d Guided 6-Step Add Country Wizard
 * Faithful to Render 01 (IDEMO_Studio_01_Add_Country) and Render 02/03 patterns.
 *
 * Enables an authorized Super Admin to onboard any new country from ZERO
 * configuration through Studio alone — without SQL, programming, or technical
 * knowledge — while strictly preserving all 2A.3a/2A.3b/2A.3c security controls.
 */

import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  ChevronLeft,
  ArrowRight,
  Lock,
  Plus,
  Trash2,
  Upload,
  Download,
  CheckCircle2,
  AlertTriangle,
  Eye,
  MapPin,
  Sparkles,
  FileSpreadsheet,
  FileJson,
  Clock,
  RotateCcw,
} from 'lucide-react';
import { Recommendation } from '../../types';
import { CountryIsoCode } from '../../config/countries';
import { getSupabaseClient } from '../../lib/supabaseClient';
import { loadRecommendations } from '../../lib/recommendationsLoader';
import {
  CountryDraftImportMode,
  CountryDraftPayloadV1,
  validateCountryDraftV1Locally,
  previewCountryDraftImportViaSupabase,
  applyCountryDraftImportViaSupabase,
} from '../../lib/countryDraftImporter';
import {
  CALLING_CODE_OPTIONS,
  COUNTRY_PRESETS,
  CURRENCY_OPTIONS,
  CountryOnboardingWizardDraft,
  CountryPersistedReadinessSummary,
  DEFAULT_UNDEPLOYED_2A3_CAPABILITIES,
  LANGUAGE_OPTIONS,
  Studio2a3BackendCapabilities,
  TIMEZONE_OPTIONS,
  WizardPendingInviteDraft,
  WizardServiceAreaDraft,
  buildJsonDraftTemplate,
  buildSpreadsheetCsvTemplate,
  getCountryFlagEmoji,
  getCountryHeroBackdrop,
  getCountryReadinessSummaryViaSupabase,
  getRecommendationAttentionFlag,
  getStudioCardPreviewMedia,
  listCountryServiceAreasViaSupabase,
  loadSavedCountryWizardDrafts,
  parseCsvToCountryDraftV1,
  probeStudio2a3BackendAvailability,
  saveCountryWizardDraft,
  slugifyServiceAreaCode,
  translateValidationIssueToPlainEnglish,
  triggerBrowserTextDownload,
  upsertCountryDraftSetupViaSupabase,
} from '../../lib/countryOnboardingSelfService';
import { StudioTeamAccessSection, TeamAccessCountsSummary } from './StudioTeamAccessSection';

export interface StudioAddCountryWizardProps {
  isSuperAdmin: boolean;
  onStepChange?: (step: number) => void;
  onCountryCreatedOrUpdated?: (countryCode: CountryIsoCode) => Promise<void> | void;
  onDraftCatalogLoaded?: (countryCode: CountryIsoCode, recs: Recommendation[]) => void;
  onExitToWorkspace: () => void;
  onFinishOpenCountry: (countryCode: CountryIsoCode) => void;
}

const WIZARD_STEPS = [
  { num: 1, label: 'Country details' },
  { num: 2, label: 'Destinations' },
  { num: 3, label: 'Recommendations' },
  { num: 4, label: 'Team & access' },
  { num: 5, label: 'Visitor preview' },
  { num: 6, label: 'Readiness' },
] as const;

export function StudioAddCountryWizard({
  isSuperAdmin,
  onStepChange,
  onCountryCreatedOrUpdated,
  onDraftCatalogLoaded,
  onExitToWorkspace,
  onFinishOpenCountry,
}: StudioAddCountryWizardProps) {
  const [step, setStep] = useState<number>(1);
  const [savedDrafts, setSavedDrafts] = useState<Record<string, CountryOnboardingWizardDraft>>(() =>
    loadSavedCountryWizardDrafts()
  );

  // Step 1: Country details
  const [selectedPresetCode, setSelectedPresetCode] = useState<string>('ES');
  const [isCustomCountry, setIsCustomCountry] = useState<boolean>(false);
  const [countryCode, setCountryCode] = useState<string>('ES');
  const [countryNameEn, setCountryNameEn] = useState<string>('Spain');
  const [countryNameLocal, setCountryNameLocal] = useState<string>('España');
  const [currencyCode, setCurrencyCode] = useState<string>('EUR');
  const [defaultLocale, setDefaultLocale] = useState<string>('es');
  const [timeZone, setTimeZone] = useState<string>('Europe/Madrid');
  const [phonePrefix, setPhonePrefix] = useState<string>('+34');
  const [isTestCountry, setIsTestCountry] = useState<boolean>(false);
  const [countryRegisteredInDb, setCountryRegisteredInDb] = useState<boolean>(false);
  const [bounds, setBounds] = useState<
    { minLat: number; maxLat: number; minLng: number; maxLng: number } | undefined
  >(COUNTRY_PRESETS[0].defaultBounds);

  // Step 2: Destinations & service areas
  const [serviceAreas, setServiceAreas] = useState<WizardServiceAreaDraft[]>([]);
  const [newAreaNameEn, setNewAreaNameEn] = useState('');
  const [newAreaNameLocal, setNewAreaNameLocal] = useState('');
  const [newAreaCodeOverride, setNewAreaCodeOverride] = useState('');

  // Step 3: Recommendations import
  const [importMode, setImportMode] = useState<CountryDraftImportMode>('full_30');
  const [draftJsonText, setDraftJsonText] = useState('');
  const [draftFileName, setDraftFileName] = useState('');
  const [showPasteArea, setShowPasteArea] = useState(false);
  const [previewSummary, setPreviewSummary] = useState<any | null>(null);
  const [previewBlocking, setPreviewBlocking] = useState<
    Array<{ headline: string; fixInstruction: string; itemKey?: string; rawCode: string }>
  >([]);
  const [previewWarningsCount, setPreviewWarningsCount] = useState(0);
  const [previewValid, setPreviewValid] = useState(false);
  const [confirmSuperAdminImport, setConfirmSuperAdminImport] = useState(false);
  const [importReceipt, setImportReceipt] = useState<any | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  // Step 4: Team & access (stabilised summary — pending invitations never count as active)
  const [pendingInvites, setPendingInvites] = useState<WizardPendingInviteDraft[]>([]);
  const [teamSummary, setTeamSummary] = useState<TeamAccessCountsSummary>({
    active: 0,
    sent: 0,
    prepared: 0,
    revoked: 0,
  });

  // Step 5 & 6: Private draft preview + Authoritative persisted database readiness summary
  const [draftPreviewRecs, setDraftPreviewRecs] = useState<Recommendation[]>([]);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [persistedReadiness, setPersistedReadiness] =
    useState<CountryPersistedReadinessSummary | null>(null);
  const [isLoadingReadiness, setIsLoadingReadiness] = useState(false);
  const [backendCaps, setBackendCaps] = useState<Studio2a3BackendCapabilities>(
    DEFAULT_UNDEPLOYED_2A3_CAPABILITIES
  );

  const [banner, setBanner] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    void probeStudio2a3BackendAvailability(getSupabaseClient()).then((caps) => {
      if (!cancelled) setBackendCaps(caps);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const isBackendPreviewOnly =
    backendCaps.checked &&
    (!backendCaps.countrySetupRpcReady ||
      !backendCaps.draftImportRpcReady ||
      !backendCaps.readinessRpcReady);

  const handleTeamChanged = useCallback((next: TeamAccessCountsSummary) => {
    setTeamSummary((prev) =>
      prev.active === next.active &&
      prev.sent === next.sent &&
      prev.prepared === next.prepared &&
      prev.revoked === next.revoked
        ? prev
        : next
    );
  }, []);

  useEffect(() => {
    onStepChange?.(step);
  }, [step, onStepChange]);

  const applyPreset = (code: string) => {
    setBanner(null);
    if (code === '__CUSTOM__') {
      setSelectedPresetCode('__CUSTOM__');
      setIsCustomCountry(true);
      setCountryCode('');
      setCountryNameEn('');
      setCountryNameLocal('');
      setCurrencyCode('EUR');
      setDefaultLocale('en');
      setTimeZone('Europe/Belgrade');
      setPhonePrefix('+99');
      setIsTestCountry(true);
      setBounds(undefined);
      setCountryRegisteredInDb(false);
      return;
    }
    const preset = COUNTRY_PRESETS.find((c) => c.code === code);
    if (!preset) return;
    setSelectedPresetCode(preset.code);
    setIsCustomCountry(false);
    setCountryCode(preset.code);
    setCountryNameEn(preset.nameEn);
    setCountryNameLocal(preset.nameLocal);
    setCurrencyCode(preset.currencyCode);
    setDefaultLocale(preset.defaultLocale);
    setTimeZone(preset.timeZone);
    setPhonePrefix(preset.phonePrefix);
    setIsTestCountry(false);
    setBounds(preset.defaultBounds);
    setCountryRegisteredInDb(false);
  };

  const handleResumeDraft = async (draft: CountryOnboardingWizardDraft) => {
    const presetMatch = COUNTRY_PRESETS.find((c) => c.code === draft.countryCode);
    setSelectedPresetCode(presetMatch ? presetMatch.code : '__CUSTOM__');
    setIsCustomCountry(!presetMatch);
    setCountryCode(draft.countryCode);
    setCountryNameEn(draft.countryNameEn);
    setCountryNameLocal(draft.countryNameLocal);
    setCurrencyCode(draft.currencyCode);
    setDefaultLocale(draft.defaultLocale);
    setTimeZone(draft.timeZone);
    setPhonePrefix(draft.phonePrefix);
    setIsTestCountry(Boolean(draft.isTestCountry));
    setBounds(draft.bounds);
    setServiceAreas(draft.serviceAreas || []);
    setPendingInvites(draft.pendingInvites || []);
    setCountryRegisteredInDb(true);
    setStep(Math.min(6, Math.max(1, draft.currentStep || 1)));
    setBanner({
      type: 'info',
      text: `Resumed saved draft for ${draft.countryNameEn} (${draft.countryCode}).`,
    });

    // Also hydrate authoritative service areas from server if deployed
    const supabase = getSupabaseClient();
    if (supabase && backendCaps.countrySetupRpcReady) {
      const liveAreas = await listCountryServiceAreasViaSupabase(supabase as any, draft.countryCode);
      if (liveAreas.success && liveAreas.serviceAreas.length > 0) {
        setServiceAreas(liveAreas.serviceAreas);
      }
    }
  };

  const persistCurrentDraftToServerAndLocal = async (
    targetStep: number,
    areasOverride?: WizardServiceAreaDraft[]
  ): Promise<boolean> => {
    if (!backendCaps.countrySetupRpcReady) {
      return false;
    }
    const cleanCode = countryCode.trim().toUpperCase();
    const cleanName = countryNameEn.trim();
    if (!/^[A-Z]{2,8}$/.test(cleanCode)) {
      setBanner({
        type: 'error',
        text: 'Enter a valid 2-letter uppercase country code (for example ES, IT, or ZQ).',
      });
      return false;
    }
    if (!cleanName) {
      setBanner({
        type: 'error',
        text: 'Enter the country name before saving your draft.',
      });
      return false;
    }

    const effectiveAreas = areasOverride ?? serviceAreas;
    const draftObj: CountryOnboardingWizardDraft = {
      countryCode: cleanCode,
      countryNameEn: cleanName,
      countryNameLocal: countryNameLocal.trim() || cleanName,
      currencyCode,
      defaultLocale,
      timeZone,
      phonePrefix,
      isTestCountry,
      currentStep: targetStep,
      serviceAreas: effectiveAreas,
      pendingInvites,
      savedAt: new Date().toISOString(),
      bounds,
    };

    const supabase = getSupabaseClient();
    if (!supabase) {
      saveCountryWizardDraft(draftObj);
      setSavedDrafts(loadSavedCountryWizardDrafts());
      setBanner({
        type: 'success',
        text: `Draft progress saved locally for ${cleanName}.`,
      });
      return true;
    }

    setIsBusy(true);
    setBanner(null);
    try {
      const res = await upsertCountryDraftSetupViaSupabase(
        supabase as any,
        {
          code: cleanCode,
          name_en: cleanName,
          name_local: countryNameLocal.trim() || cleanName,
          currency_code: currencyCode,
          phone_prefix: phonePrefix,
          default_locale: defaultLocale,
          is_test_country: isTestCountry,
          config: {
            brandTitle: `IDEMO ${cleanName}`,
            timeZone,
            bounds: bounds || undefined,
            capitalHub: {
              name: { en: effectiveAreas[0]?.name_en || cleanName },
            },
            wizardDraftStep: targetStep,
          },
        },
        effectiveAreas
      );

      if (!res?.success) {
        setBanner({
          type: 'error',
          text: res?.message || res?.error || 'Could not save country draft.',
        });
        return false;
      }

      if (Array.isArray(res.service_areas)) {
        const syncedAreas: WizardServiceAreaDraft[] = res.service_areas.map((a: any) => ({
          code: String(a.code),
          name_en: String(a.name_en),
          name_sr: String(a.name_sr || a.name_en),
        }));
        setServiceAreas(syncedAreas);
        draftObj.serviceAreas = syncedAreas;
      }

      saveCountryWizardDraft(draftObj);
      setSavedDrafts(loadSavedCountryWizardDrafts());
      setCountryRegisteredInDb(true);
      await onCountryCreatedOrUpdated?.(cleanCode as CountryIsoCode);
      setBanner({
        type: 'success',
        text: `Draft saved for ${cleanName} (${cleanCode}). Only your team can see this draft.`,
      });
      return true;
    } finally {
      setIsBusy(false);
    }
  };

  const handleAddArea = () => {
    const cleanName = newAreaNameEn.trim();
    if (!cleanName) return;
    const code = (
      newAreaCodeOverride.trim() || slugifyServiceAreaCode(countryCode, cleanName)
    ).toLowerCase();
    if (serviceAreas.some((a) => a.code === code)) {
      setBanner({
        type: 'error',
        text: `A destination area with code “${code}” already exists.`,
      });
      return;
    }
    setServiceAreas((prev) => [
      ...prev,
      {
        code,
        name_en: cleanName,
        name_sr: newAreaNameLocal.trim() || cleanName,
      },
    ]);
    setNewAreaNameEn('');
    setNewAreaNameLocal('');
    setNewAreaCodeOverride('');
    setBanner(null);
  };

  const handleUploadRecommendationFile = (file: File | undefined) => {
    if (!file) return;
    setBanner(null);
    setPreviewSummary(null);
    setPreviewBlocking([]);
    setPreviewValid(false);
    setConfirmSuperAdminImport(false);
    setImportReceipt(null);

    const reader = new FileReader();
    reader.onload = () => {
      const rawText = typeof reader.result === 'string' ? reader.result : '';
      try {
        if (file.name.toLowerCase().endsWith('.csv')) {
          const converted = parseCsvToCountryDraftV1(rawText, countryCode);
          setDraftJsonText(JSON.stringify(converted, null, 2));
        } else {
          setDraftJsonText(rawText);
        }
        setDraftFileName(file.name);
      } catch (err: any) {
        setBanner({
          type: 'error',
          text: err?.message || 'Could not read that file. Download a template and try again.',
        });
      }
    };
    reader.readAsText(file);
  };

  const handleValidateAndPreviewImport = async () => {
    setBanner(null);
    setPreviewBlocking([]);
    setPreviewSummary(null);
    setPreviewValid(false);
    setConfirmSuperAdminImport(false);
    setImportReceipt(null);

    if (!draftJsonText.trim()) {
      setPreviewBlocking([
        {
          rawCode: 'EMPTY_FILE',
          headline: 'No recommendations file selected yet.',
          fixInstruction: 'Upload a filled spreadsheet or JSON file, or paste your file content first.',
        },
      ]);
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(draftJsonText);
    } catch {
      setPreviewBlocking([
        {
          rawCode: 'INVALID_JSON',
          headline: 'This file has a formatting syntax error.',
          fixInstruction: 'Re-download the template or check for a missing comma or bracket, then upload again.',
        },
      ]);
      return;
    }

    const cc = countryCode.trim().toUpperCase();
    const localRes = validateCountryDraftV1Locally(cc, parsed, importMode);
    const localTranslated = localRes.blockingErrors.map((e) =>
      translateValidationIssueToPlainEnglish(e)
    );

    const supabase = getSupabaseClient();
    if (!supabase || !backendCaps.draftImportRpcReady) {
      setPreviewBlocking(localTranslated);
      setPreviewValid(localRes.valid);
      setPreviewSummary({
        total: localRes.total,
        roots_count: localRes.rootsCount,
        to_create: localRes.total,
        to_update: 0,
      });
      setPreviewWarningsCount(localRes.reviewWarnings.length);
      return;
    }

    setIsBusy(true);
    try {
      const srv = await previewCountryDraftImportViaSupabase(
        supabase as any,
        cc,
        parsed as CountryDraftPayloadV1,
        importMode
      );

      const serverTranslated = (srv?.blocking_errors || []).map((e: any) =>
        translateValidationIssueToPlainEnglish(e)
      );
      if (srv?.error && serverTranslated.length === 0) {
        serverTranslated.push(
          translateValidationIssueToPlainEnglish({ code: srv.error, message: srv.error })
        );
      }

      const merged = [...localTranslated];
      const seen = new Set(merged.map((m) => `${m.itemKey || ''}:${m.rawCode}`));
      for (const s of serverTranslated) {
        const sig = `${s.itemKey || ''}:${s.rawCode}`;
        if (!seen.has(sig)) {
          seen.add(sig);
          merged.push(s);
        }
      }

      setPreviewBlocking(merged);
      setPreviewSummary(
        srv?.summary || {
          total: localRes.total,
          roots_count: localRes.rootsCount,
          to_create: 0,
          to_update: 0,
        }
      );
      setPreviewWarningsCount(
        (srv?.review_warnings?.length ?? localRes.reviewWarnings.length) || 0
      );
      setPreviewValid(Boolean(localRes.valid && srv?.valid && merged.length === 0));
    } finally {
      setIsBusy(false);
    }
  };

  const handleApplyDraftImport = async () => {
    if (
      !isSuperAdmin ||
      !previewValid ||
      !confirmSuperAdminImport ||
      !backendCaps.draftImportRpcReady
    ) {
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setIsBusy(true);
    setBanner(null);
    try {
      const cc = countryCode.trim().toUpperCase();
      const parsed = JSON.parse(draftJsonText) as CountryDraftPayloadV1;
      const res = await applyCountryDraftImportViaSupabase(
        supabase as any,
        cc,
        parsed,
        importMode
      );
      if (!res?.success || !res?.applied) {
        const errInfo = translateValidationIssueToPlainEnglish({
          code: res?.error || 'IMPORT_FAILED',
          message: res?.error,
        });
        setBanner({ type: 'error', text: `${errInfo.headline} ${errInfo.fixInstruction}` });
        return;
      }
      setImportReceipt(res);
      setConfirmSuperAdminImport(false);
      await handleLoadVisitorDraftPreview(cc);
      await onCountryCreatedOrUpdated?.(cc as CountryIsoCode);
      setBanner({
        type: 'success',
        text: `Imported ${res.created ?? 0} new and updated ${res.updated ?? 0} draft places for ${countryNameEn}. All items remain private drafts.`,
      });
    } finally {
      setIsBusy(false);
    }
  };

  const refreshPersistedReadiness = useCallback(
    async (codeOverride?: string) => {
      if (!backendCaps.readinessRpcReady) {
        setPersistedReadiness(null);
        return;
      }
      const cc = (codeOverride || countryCode).trim().toUpperCase();
      if (!cc) return;
      const supabase = getSupabaseClient();
      if (!supabase) return;
      setIsLoadingReadiness(true);
      try {
        const summary = await getCountryReadinessSummaryViaSupabase(supabase as any, cc);
        if (summary) {
          setPersistedReadiness(summary);
        }
      } finally {
        setIsLoadingReadiness(false);
      }
    },
    [countryCode, backendCaps.readinessRpcReady]
  );

  const handleLoadVisitorDraftPreview = async (codeOverride?: string) => {
    const cc = (codeOverride || countryCode).trim().toUpperCase();
    if (!cc) return;
    setIsLoadingPreview(true);
    try {
      const [res] = await Promise.all([
        loadRecommendations({
          includeDraftsForCountryCode: cc as CountryIsoCode,
        }),
        refreshPersistedReadiness(cc),
      ]);
      const loaded = Array.isArray(res?.data) ? res.data : [];
      setDraftPreviewRecs(loaded);
      onDraftCatalogLoaded?.(cc as CountryIsoCode, loaded);
    } finally {
      setIsLoadingPreview(false);
    }
  };

  useEffect(() => {
    if (step === 5 && countryCode.trim()) {
      void handleLoadVisitorDraftPreview();
    } else if (step === 6 && countryCode.trim()) {
      void refreshPersistedReadiness();
    }
  }, [step, countryCode, refreshPersistedReadiness]);

  const parsedPreviewItems = useMemo(() => {
    if (!draftJsonText.trim()) return [];
    try {
      const obj = JSON.parse(draftJsonText);
      return Array.isArray(obj?.recommendations) ? obj.recommendations : [];
    } catch {
      return [];
    }
  }, [draftJsonText]);

  const savedDraftEntries = Object.values(savedDrafts);
  const displayCountryName = countryNameEn.trim() || 'New country';
  const flagEmoji = getCountryFlagEmoji(countryCode);
  const heroImage = getCountryHeroBackdrop(countryCode);

  return (
    <div
      data-testid="studio-add-country-wizard"
      className="space-y-6 font-sans text-[#2D3025] max-w-[920px]"
    >
      {/* Top Breadcrumb + Title + 6-Step Progress Bar (matches Render 01) */}
      <div className="space-y-3">
        <button
          type="button"
          data-testid="wizard-back-workspace-btn"
          onClick={onExitToWorkspace}
          className="inline-flex items-center gap-1 text-sm font-medium text-[#2D3025] hover:text-[#800020] transition-colors cursor-pointer"
        >
          <ChevronLeft size={16} />
          <span>Workspace</span>
        </button>

        <h1 className="font-serif text-[32px] sm:text-[38px] font-bold tracking-tight text-[#2D3025] leading-none">
          Add country
        </h1>

        {/* Step Indicator + 6 Horizontal Bars */}
        <div className="flex flex-wrap items-center gap-4 pt-1">
          <span
            data-testid="wizard-step-label"
            className="text-sm font-medium text-[#4A4C40] tabular-nums whitespace-nowrap"
          >
            Step {step} of 6 · {WIZARD_STEPS[step - 1]?.label}
          </span>
          <div className="flex items-center gap-2 flex-1 max-w-[380px]">
            {WIZARD_STEPS.map((s) => {
              const isReached =
                s.num <= step || countryRegisteredInDb || isBackendPreviewOnly;
              const isActiveOrDone = s.num <= step;
              return (
                <button
                  key={s.num}
                  type="button"
                  disabled={!isReached}
                  onClick={() => isReached && setStep(s.num)}
                  title={`Step ${s.num}: ${s.label}`}
                  aria-label={`Go to Step ${s.num}: ${s.label}`}
                  className={`h-1.5 flex-1 rounded-full transition-colors ${
                    isActiveOrDone
                      ? 'bg-[#800020]'
                      : 'bg-[#DDD8CC] hover:bg-[#C9C3B4]'
                  } ${isReached ? 'cursor-pointer' : 'cursor-default'}`}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Undeployed Backend Safeguard Banner */}
      {isBackendPreviewOnly && (
        <div
          data-testid="wizard-backend-pending-notice"
          className="px-4 py-3.5 rounded-2xl bg-[#F5F3EC] border border-[#DDD8CC] text-sm text-[#3F4136] flex items-start gap-2.5"
        >
          <Lock size={16} className="text-[#800020] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-semibold text-[#1F2119]">
              Read-only preview — country onboarding database functions are not deployed yet
            </p>
            <p className="text-xs text-[#4A4C40]">
              You can walk through all 6 steps and validate files locally, while saving drafts to the database and importing records remain safely disabled until the Package 2A.3 backend deployment is approved.
            </p>
          </div>
        </div>
      )}

      {/* Resume Saved Drafts Strip (only when saved drafts exist on Step 1) */}
      {step === 1 && savedDraftEntries.length > 0 && (
        <div
          data-testid="wizard-resume-drafts-strip"
          className="p-4 rounded-2xl bg-[#F5F3EC] border border-[#E2DDD0] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-sm text-[#2D3025]">
            <Clock size={16} className="text-[#5D6B3C] shrink-0" />
            <span>
              <strong>Resume a saved draft:</strong> continue where you left off.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {savedDraftEntries.slice(0, 4).map((d) => (
              <button
                key={d.countryCode}
                type="button"
                data-testid={`resume-draft-${d.countryCode}`}
                onClick={() => void handleResumeDraft(d)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white border border-[#D7D3C7] hover:border-[#800020] text-xs font-semibold text-[#2D3025] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw size={12} className="text-[#800020]" />
                <span>
                  {d.countryNameEn} ({d.countryCode}) · Step {d.currentStep}/6
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Feedback Notice */}
      {banner && (
        <div
          data-testid="wizard-banner"
          className={`p-4 rounded-2xl border text-sm flex items-start gap-2.5 ${
            banner.type === 'success'
              ? 'bg-[#EEF4E8] border-[#C9DAB8] text-[#2D451F]'
              : banner.type === 'error'
                ? 'bg-[#FBECEC] border-[#EAC2C2] text-[#7D1821]'
                : 'bg-[#F5F3EC] border-[#DFDBD0] text-[#2D3025]'
          }`}
        >
          {banner.type === 'error' ? (
            <AlertTriangle size={17} className="shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 size={17} className="shrink-0 mt-0.5 text-[#5D6B3C]" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* ================================================================= */}
      {/* STEP 1 — COUNTRY DETAILS (Faithful to Render 01)                  */}
      {/* ================================================================= */}
      {step === 1 && (
        <div className="space-y-5">
          {/* Editorial Hero Country Banner Card (Matches Render 01) */}
          <div className="relative rounded-2xl border border-[#DDD8CC] bg-[#FAF9F5] overflow-hidden shadow-[0_1px_2px_rgba(45,48,37,0.03)]">
            {/* Mobile top panorama */}
            <div className="sm:hidden relative h-40 w-full overflow-hidden">
              <img
                src={heroImage}
                alt={`${displayCountryName} landscape preview`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(250,249,245,0) 45%, rgba(250,249,245,0.92) 92%, #FAF9F5 100%)',
                }}
              />
            </div>

            {/* Desktop & tablet right panorama */}
            <img
              src={heroImage}
              alt={`${displayCountryName} landscape preview`}
              referrerPolicy="no-referrer"
              className="hidden sm:block absolute inset-y-0 right-0 w-[68%] h-full object-cover object-center"
            />
            <div
              className="hidden sm:block absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(90deg, #FAF9F5 0%, #FAF9F5 33%, rgba(250,249,245,0.92) 46%, rgba(250,249,245,0.10) 68%, rgba(250,249,245,0) 100%)',
              }}
            />

            <div className="relative z-10 px-5 pb-6 pt-1 sm:p-8 max-w-[380px] sm:min-h-[208px] flex flex-col justify-center space-y-3">
              <h2
                data-testid="wizard-hero-country-name"
                className="font-serif text-[36px] sm:text-[42px] font-bold text-[#1F2119] leading-none tracking-tight"
              >
                {displayCountryName}
              </h2>
              <div className="flex items-center gap-2.5">
                <span className="text-2xl leading-none" role="img" aria-label={displayCountryName}>
                  {flagEmoji}
                </span>
                <span className="px-2.5 py-0.5 rounded-md bg-[#EFE6C8] text-[#6B4E14] text-xs font-semibold">
                  Draft
                </span>
              </div>
              <p className="text-sm font-medium text-[#3F4136]">
                Only your team can see this draft.
              </p>
            </div>
          </div>

          {/* Country Details Card */}
          <div className="bg-white border border-[#DDD8CC] rounded-2xl p-6 space-y-5 shadow-[0_1px_2px_rgba(45,48,37,0.03)]">
            <h3 className="font-serif text-[23px] font-bold text-[#1F2119] tracking-tight">
              Country details
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
              {/* Country Selector */}
              <div className="space-y-1.5">
                <label
                  htmlFor="wizard-country-select"
                  className="block text-[11px] font-bold uppercase tracking-[0.09em] text-[#3F4136]"
                >
                  COUNTRY
                </label>
                <select
                  id="wizard-country-select"
                  data-testid="wizard-country-preset-select"
                  value={selectedPresetCode}
                  onChange={(e) => applyPreset(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#CFCAC0] focus:border-[#800020] text-sm font-medium text-[#1F2119] outline-none cursor-pointer"
                >
                  {COUNTRY_PRESETS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.nameEn}
                    </option>
                  ))}
                  <option value="__CUSTOM__">+ Add another country (custom)...</option>
                </select>
              </div>

              {/* Country Code */}
              <div className="space-y-1.5">
                <label
                  htmlFor="wizard-country-code"
                  className="block text-[11px] font-bold uppercase tracking-[0.09em] text-[#3F4136]"
                >
                  COUNTRY CODE
                </label>
                <div className="relative">
                  <input
                    id="wizard-country-code"
                    data-testid="wizard-country-code-input"
                    type="text"
                    maxLength={8}
                    readOnly={!isCustomCountry || countryRegisteredInDb}
                    value={countryCode}
                    onChange={(e) =>
                      setCountryCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))
                    }
                    placeholder="e.g. ZQ"
                    className={`w-full h-11 px-3.5 pr-10 rounded-xl border text-sm font-semibold uppercase tracking-wide outline-none ${
                      !isCustomCountry || countryRegisteredInDb
                        ? 'bg-[#FAF9F5] border-[#DFDBD0] text-[#1F2119]'
                        : 'bg-white border-[#CFCAC0] focus:border-[#800020] text-[#1F2119]'
                    }`}
                  />
                  {(!isCustomCountry || countryRegisteredInDb) && (
                    <Lock
                      size={15}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#5B5D51]"
                    />
                  )}
                </div>
              </div>

              {/* Custom Country Name Inputs when adding a brand-new country */}
              {isCustomCountry && (
                <>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="wizard-custom-name-en"
                      className="block text-[11px] font-bold uppercase tracking-[0.09em] text-[#3F4136]"
                    >
                      COUNTRY NAME (ENGLISH)
                    </label>
                    <input
                      id="wizard-custom-name-en"
                      data-testid="wizard-custom-name-input"
                      type="text"
                      value={countryNameEn}
                      onChange={(e) => setCountryNameEn(e.target.value)}
                      placeholder="e.g. Zelenia"
                      className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#CFCAC0] focus:border-[#800020] text-sm font-medium text-[#1F2119] outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="wizard-custom-name-local"
                      className="block text-[11px] font-bold uppercase tracking-[0.09em] text-[#3F4136]"
                    >
                      LOCAL COUNTRY NAME (OPTIONAL)
                    </label>
                    <input
                      id="wizard-custom-name-local"
                      data-testid="wizard-custom-local-name-input"
                      type="text"
                      value={countryNameLocal}
                      onChange={(e) => setCountryNameLocal(e.target.value)}
                      placeholder="e.g. Zelenija"
                      className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#CFCAC0] focus:border-[#800020] text-sm font-medium text-[#1F2119] outline-none"
                    />
                  </div>
                </>
              )}

              {/* Currency */}
              <div className="space-y-1.5">
                <label
                  htmlFor="wizard-currency"
                  className="block text-[11px] font-bold uppercase tracking-[0.09em] text-[#3F4136]"
                >
                  CURRENCY
                </label>
                <select
                  id="wizard-currency"
                  data-testid="wizard-currency-select"
                  value={currencyCode}
                  onChange={(e) => setCurrencyCode(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#CFCAC0] focus:border-[#800020] text-sm font-medium text-[#1F2119] outline-none cursor-pointer"
                >
                  {CURRENCY_OPTIONS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Language */}
              <div className="space-y-1.5">
                <label
                  htmlFor="wizard-language"
                  className="block text-[11px] font-bold uppercase tracking-[0.09em] text-[#3F4136]"
                >
                  LANGUAGE
                </label>
                <select
                  id="wizard-language"
                  data-testid="wizard-language-select"
                  value={defaultLocale}
                  onChange={(e) => setDefaultLocale(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#CFCAC0] focus:border-[#800020] text-sm font-medium text-[#1F2119] outline-none cursor-pointer"
                >
                  {LANGUAGE_OPTIONS.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Time Zone */}
              <div className="space-y-1.5">
                <label
                  htmlFor="wizard-timezone"
                  className="block text-[11px] font-bold uppercase tracking-[0.09em] text-[#3F4136]"
                >
                  TIME ZONE
                </label>
                <select
                  id="wizard-timezone"
                  data-testid="wizard-timezone-select"
                  value={timeZone}
                  onChange={(e) => setTimeZone(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#CFCAC0] focus:border-[#800020] text-sm font-medium text-[#1F2119] outline-none cursor-pointer"
                >
                  {TIMEZONE_OPTIONS.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </div>

              {/* Calling Code */}
              <div className="space-y-1.5">
                <label
                  htmlFor="wizard-calling-code"
                  className="block text-[11px] font-bold uppercase tracking-[0.09em] text-[#3F4136]"
                >
                  CALLING CODE
                </label>
                <select
                  id="wizard-calling-code"
                  data-testid="wizard-calling-code-select"
                  value={phonePrefix}
                  onChange={(e) => setPhonePrefix(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#CFCAC0] focus:border-[#800020] text-sm font-medium text-[#1F2119] outline-none cursor-pointer"
                >
                  {CALLING_CODE_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {isCustomCountry && (
              <label className="flex items-center gap-2.5 pt-2 text-xs text-[#5B5D51] cursor-pointer">
                <input
                  type="checkbox"
                  data-testid="wizard-test-country-checkbox"
                  checked={isTestCountry}
                  onChange={(e) => setIsTestCountry(e.target.checked)}
                  className="accent-[#800020] w-4 h-4"
                />
                <span>Mark as private test sandbox (permanently prevented from public launch)</span>
              </label>
            )}
          </div>

          {/* Step 1 Footer Buttons (matches Render 01) */}
          <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
            <button
              type="button"
              data-testid="wizard-save-draft-btn"
              disabled={isBusy || !isSuperAdmin || !backendCaps.countrySetupRpcReady}
              title={
                !backendCaps.countrySetupRpcReady
                  ? 'Disabled until Package 2A.3 database functions are deployed'
                  : undefined
              }
              onClick={() => void persistCurrentDraftToServerAndLocal(1)}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white border border-[#D4CFC3] hover:border-[#2D3025] text-sm font-semibold text-[#2D3025] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              Save draft
            </button>
            <button
              type="button"
              data-testid="wizard-continue-destinations-btn"
              disabled={isBusy || (!isSuperAdmin && !isBackendPreviewOnly)}
              onClick={async () => {
                if (!backendCaps.countrySetupRpcReady) {
                  setStep(2);
                  return;
                }
                const ok = await persistCurrentDraftToServerAndLocal(2);
                if (ok) setStep(2);
              }}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <span>Continue to destinations</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* STEP 2 — DESTINATIONS & SERVICE AREAS                             */}
      {/* ================================================================= */}
      {step === 2 && (
        <div className="space-y-5">
          <div className="bg-white border border-[#E4E0D6] rounded-2xl p-6 space-y-5 shadow-[0_1px_2px_rgba(45,48,37,0.03)]">
            <div>
              <h2 className="font-serif text-[24px] font-bold text-[#2D3025] tracking-tight">
                Destinations &amp; regions for {displayCountryName}
              </h2>
              <p className="text-sm text-[#5B5D51] mt-1">
                Add the main travel areas visitors will explore. Places you import next will connect to these regions.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-5 space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.09em] text-[#5B5D51]">
                  REGION NAME
                </label>
                <input
                  type="text"
                  data-testid="wizard-area-name-input"
                  value={newAreaNameEn}
                  onChange={(e) => setNewAreaNameEn(e.target.value)}
                  placeholder="e.g. Capital & Old Quarter"
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#D7D3C7] focus:border-[#800020] text-sm text-[#2D3025] outline-none"
                />
              </div>

              <div className="sm:col-span-4 space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.09em] text-[#5B5D51]">
                  LOCAL NAME (OPTIONAL)
                </label>
                <input
                  type="text"
                  data-testid="wizard-area-local-input"
                  value={newAreaNameLocal}
                  onChange={(e) => setNewAreaNameLocal(e.target.value)}
                  placeholder="e.g. Glavni grad"
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#D7D3C7] focus:border-[#800020] text-sm text-[#2D3025] outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <button
                  type="button"
                  data-testid="wizard-add-area-btn"
                  disabled={!newAreaNameEn.trim()}
                  onClick={handleAddArea}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2D3025] hover:bg-[#3E4234] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45"
                >
                  <Plus size={16} />
                  <span>Add region</span>
                </button>
              </div>
            </div>

            {serviceAreas.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#FAF9F5] border border-dashed border-[#D7D3C7] text-center text-sm text-[#6B6D61]">
                Add at least one destination area above (for example, your capital city and coastal or mountain regions).
              </div>
            ) : (
              <div
                data-testid="wizard-areas-list"
                className="divide-y divide-[#ECE8DE] rounded-xl border border-[#E4E0D6] overflow-hidden"
              >
                {serviceAreas.map((area) => (
                  <div
                    key={area.code}
                    className="px-4 py-3.5 bg-white flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <MapPin size={16} className="text-[#800020] shrink-0" />
                      <div className="min-w-0">
                        <p className="font-serif text-base font-bold text-[#2D3025] truncate">
                          {area.name_en}
                        </p>
                        <p className="text-xs text-[#6B6D61] truncate">
                          {area.name_sr !== area.name_en ? `${area.name_sr} · ` : ''}
                          Area reference: <span className="font-mono">{area.code}</span>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setServiceAreas((prev) => prev.filter((a) => a.code !== area.code))
                      }
                      aria-label={`Remove ${area.name_en}`}
                      className="p-2 rounded-lg text-[#7B7D6F] hover:text-[#800020] hover:bg-[#FBECEC] cursor-pointer"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#D4CFC3] text-sm font-semibold text-[#2D3025] cursor-pointer"
            >
              Back
            </button>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={isBusy || !backendCaps.countrySetupRpcReady}
                title={
                  !backendCaps.countrySetupRpcReady
                    ? 'Disabled until Package 2A.3 database functions are deployed'
                    : undefined
                }
                onClick={() => void persistCurrentDraftToServerAndLocal(2)}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white border border-[#D4CFC3] hover:border-[#2D3025] text-sm font-semibold text-[#2D3025] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Save draft
              </button>
              <button
                type="button"
                data-testid="wizard-continue-recommendations-btn"
                disabled={isBusy || (backendCaps.countrySetupRpcReady && serviceAreas.length === 0)}
                onClick={async () => {
                  if (!backendCaps.countrySetupRpcReady) {
                    setStep(3);
                    return;
                  }
                  const ok = await persistCurrentDraftToServerAndLocal(3);
                  if (ok) setStep(3);
                }}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <span>Continue to recommendations</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* STEP 3 — RECOMMENDATIONS IMPORT                                   */}
      {/* ================================================================= */}
      {step === 3 && (
        <div className="space-y-5">
          {/* Import Strip (matches Render 02 aesthetic) */}
          <div className="bg-white border border-[#E4E0D6] rounded-2xl p-5 sm:p-6 space-y-5 shadow-[0_1px_2px_rgba(45,48,37,0.03)]">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#ECE8DE]">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-[#800020] text-white flex items-center justify-center shrink-0">
                  <Upload size={20} />
                </div>
                <div>
                  <h2 className="font-serif text-[22px] font-bold text-[#2D3025] leading-tight">
                    Import recommendations
                  </h2>
                  <p className="text-xs text-[#6B6D61] mt-0.5">
                    Every place is imported safely as a private draft. Approved photos are never overwritten.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  data-testid="wizard-download-csv-template-btn"
                  onClick={() => {
                    const csv = buildSpreadsheetCsvTemplate(
                      countryCode,
                      displayCountryName,
                      serviceAreas
                    );
                    triggerBrowserTextDownload(
                      `IDEMO_${countryCode}_Recommendations_Template.csv`,
                      csv,
                      'text/csv;charset=utf-8'
                    );
                  }}
                  className="text-sm font-medium text-[#2D3025] underline underline-offset-4 hover:text-[#800020] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileSpreadsheet size={15} className="text-[#5D6B3C]" />
                  <span>Download CSV template (opens in Excel)</span>
                </button>

                <button
                  type="button"
                  data-testid="wizard-download-json-template-btn"
                  onClick={() => {
                    const tpl = buildJsonDraftTemplate(
                      countryCode,
                      displayCountryName,
                      serviceAreas
                    );
                    triggerBrowserTextDownload(
                      `IDEMO_${countryCode}_Draft_Template.json`,
                      JSON.stringify(tpl, null, 2)
                    );
                  }}
                  className="text-xs font-medium text-[#5B5D51] hover:text-[#2D3025] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download size={13} />
                  <span>JSON template</span>
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,.csv,application/json,text/csv"
                  className="hidden"
                  data-testid="wizard-draft-file-input"
                  onChange={(e) => handleUploadRecommendationFile(e.target.files?.[0])}
                />
                <button
                  type="button"
                  data-testid="wizard-upload-file-btn"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-[#800020] text-[#800020] hover:bg-[#800020] hover:text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  Upload file
                </button>
              </div>
            </div>

            {/* Package Size Selector & Optional Paste */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-[#5B5D51]">
                  Package type:
                </label>
                <select
                  data-testid="wizard-import-mode-select"
                  value={importMode}
                  onChange={(e) => {
                    setImportMode(e.target.value as CountryDraftImportMode);
                    setPreviewValid(false);
                    setConfirmSuperAdminImport(false);
                  }}
                  className="h-10 px-3 rounded-xl bg-[#FAF9F5] border border-[#D7D3C7] text-sm font-medium text-[#2D3025] outline-none cursor-pointer"
                >
                  <option value="full_30">Full country package (30 places, 5 signature Roots)</option>
                  <option value="patch_draft">Update selected drafts (1–29 places)</option>
                  <option value="single_test">Single test draft (1+ signature Roots)</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => setShowPasteArea((p) => !p)}
                className="text-xs font-semibold text-[#5D6B3C] hover:text-[#2D3025] inline-flex items-center gap-1 cursor-pointer self-start sm:self-auto"
              >
                <FileJson size={14} />
                <span>{showPasteArea ? 'Hide text editor' : 'Or paste file content'}</span>
              </button>
            </div>

            {draftFileName && (
              <div
                data-testid="wizard-loaded-file-pill"
                className="px-4 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#E4E0D6] text-sm flex items-center justify-between gap-3"
              >
                <span>
                  Ready to check: <strong>{draftFileName}</strong> ({parsedPreviewItems.length} places found)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDraftFileName('');
                    setDraftJsonText('');
                    setPreviewSummary(null);
                    setPreviewBlocking([]);
                    setPreviewValid(false);
                  }}
                  className="text-xs font-semibold text-[#800020] hover:underline cursor-pointer"
                >
                  Remove
                </button>
              </div>
            )}

            {showPasteArea && (
              <textarea
                rows={5}
                data-testid="wizard-draft-json-textarea"
                value={draftJsonText}
                onChange={(e) => {
                  setDraftJsonText(e.target.value);
                  setPreviewValid(false);
                  setConfirmSuperAdminImport(false);
                }}
                placeholder="Paste your IDEMO-country-draft-v1 file content here..."
                className="w-full p-3.5 rounded-xl bg-[#FAF9F5] border border-[#D7D3C7] font-mono text-xs text-[#2D3025] outline-none"
              />
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-testid="wizard-validate-preview-btn"
                disabled={isBusy || !draftJsonText.trim()}
                onClick={() => void handleValidateAndPreviewImport()}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2D3025] hover:bg-[#3E4234] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Eye size={16} />
                <span>{isBusy ? 'Checking file...' : 'Validate & preview'}</span>
              </button>
            </div>

            {/* Plain-English Corrective Error Cards */}
            {previewBlocking.length > 0 && (
              <div
                data-testid="wizard-validation-errors"
                className="p-4 rounded-2xl bg-[#FBECEC] border border-[#EAC2C2] space-y-3"
              >
                <div className="flex items-center gap-2 text-[#7D1821] font-semibold text-sm">
                  <AlertTriangle size={17} />
                  <span>
                    Please fix {previewBlocking.length}{' '}
                    {previewBlocking.length === 1 ? 'item' : 'items'} before importing
                  </span>
                </div>
                <ul className="space-y-2.5">
                  {previewBlocking.slice(0, 6).map((err, i) => (
                    <li
                      key={`${err.rawCode}-${i}`}
                      className="p-3 rounded-xl bg-white border border-[#F0D3D3] text-sm"
                    >
                      <p className="font-semibold text-[#7D1821]">{err.headline}</p>
                      <p className="text-xs text-[#5B5D51] mt-1">
                        <strong>How to fix:</strong> {err.fixInstruction}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Authoritative Pre-Import Preview & Explicit Super Admin Confirmation */}
            {previewValid && previewSummary && (
              <div
                data-testid="wizard-preview-ready-card"
                className="p-5 rounded-2xl bg-[#FAF9F5] border border-[#C9DAB8] space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[#2D451F]">
                    <CheckCircle2 size={18} className="text-[#5D6B3C]" />
                    <h3 className="font-serif text-lg font-bold">
                      Preview passed — ready to import as private drafts
                    </h3>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#EBF2E4] text-[#3B5728] text-xs font-semibold">
                    No changes saved yet
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                  <div className="p-3 rounded-xl bg-white border border-[#E4E0D6]">
                    <span className="text-xs text-[#6B6D61] block">Places in file</span>
                    <span className="font-serif text-2xl font-bold tabular-nums">
                      {previewSummary.total ?? 0}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-[#E4E0D6]">
                    <span className="text-xs text-[#6B6D61] block">Signature Roots</span>
                    <span className="font-serif text-2xl font-bold text-[#800020] tabular-nums">
                      {previewSummary.roots_count ?? 0}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-[#E4E0D6]">
                    <span className="text-xs text-[#6B6D61] block">New drafts</span>
                    <span className="font-serif text-2xl font-bold text-[#4E6932] tabular-nums">
                      {previewSummary.to_create ?? 0}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-[#E4E0D6]">
                    <span className="text-xs text-[#6B6D61] block">Draft updates</span>
                    <span className="font-serif text-2xl font-bold tabular-nums">
                      {previewSummary.to_update ?? 0}
                    </span>
                  </div>
                </div>

                {previewWarningsCount > 0 && (
                  <p className="text-xs text-[#6B4B10] bg-[#FAF3DF] border border-[#E7D39B] px-3.5 py-2.5 rounded-xl">
                    Note: {previewWarningsCount} non-blocking editorial checks (such as photos awaiting human approval) can be completed after import.
                  </p>
                )}

                <div className="pt-2 border-t border-[#E4E0D6] space-y-3">
                  <label className="flex items-start gap-2.5 text-sm text-[#2D3025] cursor-pointer">
                    <input
                      type="checkbox"
                      data-testid="wizard-confirm-import-checkbox"
                      checked={confirmSuperAdminImport}
                      onChange={(e) => setConfirmSuperAdminImport(e.target.checked)}
                      className="accent-[#800020] w-4 h-4 mt-0.5"
                    />
                    <span>
                      As Super Admin, I confirm importing these {previewSummary.total ?? 0} places into{' '}
                      <strong>{displayCountryName}</strong> as private drafts (invisible to visitors; photos remain unapproved).
                    </span>
                  </label>

                  <button
                    type="button"
                    data-testid="wizard-confirm-import-btn"
                    disabled={
                      isBusy ||
                      !confirmSuperAdminImport ||
                      !isSuperAdmin ||
                      !backendCaps.draftImportRpcReady
                    }
                    title={
                      !backendCaps.draftImportRpcReady
                        ? 'Disabled until Package 2A.3 import database functions are deployed'
                        : undefined
                    }
                    onClick={() => void handleApplyDraftImport()}
                    className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    {isBusy
                      ? 'Importing drafts...'
                      : !backendCaps.draftImportRpcReady
                        ? 'Import disabled (backend pending)'
                        : 'Confirm & import drafts'}
                  </button>
                </div>
              </div>
            )}

            {importReceipt?.applied && (
              <div
                data-testid="wizard-import-receipt"
                className="p-4 rounded-2xl bg-[#EEF4E8] border border-[#C9DAB8] text-sm text-[#2D451F] flex flex-wrap items-center justify-between gap-2"
              >
                <span className="font-semibold">
                  Imported {importReceipt.created} new · {importReceipt.updated} updated drafts into {displayCountryName}
                  {importReceipt.roots_collection_id ? ` (Roots collection ready)` : ''}.
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#D4CFC3] text-sm font-semibold text-[#2D3025] cursor-pointer"
            >
              Back
            </button>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={isBusy || !backendCaps.countrySetupRpcReady}
                onClick={() => void persistCurrentDraftToServerAndLocal(3)}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white border border-[#D4CFC3] text-sm font-semibold text-[#2D3025] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Save draft
              </button>
              <button
                type="button"
                data-testid="wizard-continue-team-btn"
                onClick={async () => {
                  if (backendCaps.countrySetupRpcReady) {
                    await persistCurrentDraftToServerAndLocal(4);
                  }
                  setStep(4);
                }}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <span>Continue to team &amp; access</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* STEP 4 — TEAM & ACCESS (Reuses StudioTeamAccessSection)           */}
      {/* ================================================================= */}
      {step === 4 && (
        <div className="space-y-5">
          <StudioTeamAccessSection
            countryCode={countryCode}
            countryName={displayCountryName}
            isSuperAdmin={isSuperAdmin}
            embeddedInWizard
            pendingInvites={pendingInvites}
            onPendingInvitesChange={setPendingInvites}
            onTeamChanged={handleTeamChanged}
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#D4CFC3] text-sm font-semibold text-[#2D3025] cursor-pointer"
            >
              Back
            </button>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={isBusy || !backendCaps.countrySetupRpcReady}
                onClick={() => void persistCurrentDraftToServerAndLocal(4)}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white border border-[#D4CFC3] text-sm font-semibold text-[#2D3025] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Save draft
              </button>
              <button
                type="button"
                data-testid="wizard-continue-preview-btn"
                onClick={async () => {
                  if (backendCaps.countrySetupRpcReady) {
                    await persistCurrentDraftToServerAndLocal(5);
                  }
                  setStep(5);
                }}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <span>Continue to visitor preview</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* STEP 5 — DRAFT VISITOR PREVIEW (includeDraftsForCountryCode)      */}
      {/* ================================================================= */}
      {step === 5 && (
        <div className="space-y-5">
          <div className="bg-white border border-[#E4E0D6] rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-[24px] font-bold text-[#2D3025]">
                  Draft preview for {displayCountryName}
                </h2>
                <p className="text-sm text-[#5B5D51] mt-0.5">
                  Loaded privately for Studio review only — zero changes to public traveler caches.
                </p>
              </div>
              <span
                data-testid="wizard-step5-db-counts"
                className="px-3 py-1 rounded-full bg-[#EFE6C8] text-[#7A5A1A] text-xs font-semibold tabular-nums"
              >
                {persistedReadiness ? persistedReadiness.recommendations_total : draftPreviewRecs.length} draft places
                {persistedReadiness
                  ? ` · ${persistedReadiness.mandatory_roots_count} mandatory Roots`
                  : ''}
              </span>
            </div>

            {isLoadingPreview ? (
              <p className="text-sm text-[#4A4C40] py-6">Loading draft places...</p>
            ) : draftPreviewRecs.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#FAF9F5] border border-[#E4E0D6] text-sm text-[#4A4C40]">
                No draft places imported yet. Return to Step 3 to upload your CSV or JSON file, or continue to Readiness review.
              </div>
            ) : (
              <div
                data-testid="wizard-draft-preview-grid"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
              >
                {draftPreviewRecs.slice(0, 6).map((rec) => {
                  const media = getStudioCardPreviewMedia(rec as any);
                  const flag = getRecommendationAttentionFlag(rec);
                  return (
                    <div
                      key={rec.id}
                      className="rounded-2xl border border-[#DFDBD0] bg-white overflow-hidden flex flex-col"
                    >
                      <div className="relative aspect-[16/10] bg-[#ECE8DE] overflow-hidden">
                        <img
                          src={media.src}
                          alt={rec.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        {flag && (
                          <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-[#F7D774] text-[#4C3908] text-[11px] font-semibold inline-flex items-center gap-1 shadow-xs">
                            <AlertTriangle size={12} />
                            {flag}
                          </span>
                        )}
                      </div>
                      <div className="p-3.5 space-y-1 flex-1 flex flex-col justify-between">
                        <div>
                          <p className="text-xs text-[#4A4C40] flex items-center gap-1 truncate">
                            <MapPin size={12} className="text-[#800020] shrink-0" />
                            <span className="truncate">{rec.location || displayCountryName}</span>
                          </p>
                          <h4 className="font-serif text-[17px] font-bold text-[#1F2119] leading-snug mt-0.5 line-clamp-2">
                            {rec.title}
                          </h4>
                        </div>
                        <div className="pt-2 flex items-center justify-between text-xs text-[#4A4C40]">
                          <span className="px-2 py-0.5 rounded-md bg-[#EFE6C8] text-[#705315] font-semibold">
                            Draft
                          </span>
                          <span>{rec.duration || '2 hours'}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep(4)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#D4CFC3] text-sm font-semibold text-[#2D3025] cursor-pointer"
            >
              Back
            </button>
            <button
              type="button"
              data-testid="wizard-continue-readiness-btn"
              onClick={async () => {
                if (backendCaps.countrySetupRpcReady) {
                  await persistCurrentDraftToServerAndLocal(6);
                }
                if (backendCaps.readinessRpcReady) {
                  await refreshPersistedReadiness();
                }
                setStep(6);
              }}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Continue to readiness review</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* STEP 6 — AUTHORITATIVE PERSISTED READINESS REVIEW                 */}
      {/* ================================================================= */}
      {step === 6 && (() => {
        const dbReady = persistedReadiness;
        const areasCount = dbReady ? dbReady.service_areas_count : 0;
        const recsTotal = dbReady ? dbReady.recommendations_total : 0;
        const mandatoryRoots = dbReady ? dbReady.mandatory_roots_count : 0;
        const rootsCollectionMembers = dbReady ? dbReady.roots_collection_member_count : 0;
        const missingMedia = dbReady ? dbReady.recommendations_missing_approved_media : 0;
        const activeTeamCount = dbReady ? dbReady.team_active_count : 0;
        const sentInvitesCount = dbReady ? dbReady.team_sent_invitations_count : 0;
        const revokedTeamCount = dbReady ? dbReady.team_revoked_count : 0;
        const preparedOnlyCount = teamSummary.prepared;

        const profileReady = Boolean(dbReady?.country_exists);
        const areasReady = areasCount > 0;
        const recsReady =
          recsTotal >= 30 && mandatoryRoots === 5 && rootsCollectionMembers === 5;
        // Pending invitations (Sent or Prepared) NEVER satisfy active team readiness
        const teamReady = activeTeamCount > 0;

        return (
          <div className="space-y-5">
            <div
              data-testid="wizard-readiness-card"
              className="bg-white border border-[#DFDBD0] rounded-2xl p-6 space-y-5 shadow-[0_1px_2px_rgba(45,48,37,0.03)]"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#ECE8DE]">
                <div>
                  <h2 className="font-serif text-[26px] font-bold text-[#1F2119]">
                    Readiness summary for {dbReady?.name_en || displayCountryName}
                  </h2>
                  <p className="text-sm text-[#4A4C40] mt-1">
                    Live database totals for your private draft workspace. Nothing is visible to travelers until explicitly launched.
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#EFE6C8] text-[#705315] text-xs font-semibold">
                  {dbReady?.public_launch_status === 'LIVE' ? 'Live' : 'Private Draft'}
                </span>
              </div>

              {backendCaps.checked && !backendCaps.readinessRpcReady && (
                <div className="p-4 rounded-xl bg-[#FAF9F5] border border-[#E2DDD0] text-xs text-[#4A4C40]">
                  Authoritative database readiness totals are paused until Package 2A.3 database functions are deployed. Studio never substitutes inferred counts.
                </div>
              )}

              {isLoadingReadiness && !dbReady ? (
                <p className="text-sm text-[#4A4C40] py-4">Loading live readiness counts from database...</p>
              ) : (
                <div className="divide-y divide-[#ECE8DE] text-sm">
                  <div className="py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {profileReady ? (
                        <CheckCircle2 size={18} className="text-[#5D6B3C] shrink-0" />
                      ) : (
                        <AlertTriangle size={18} className="text-[#B87D14] shrink-0" />
                      )}
                      <div>
                        <p className="font-semibold text-[#1F2119]">Country profile</p>
                        <p className="text-xs text-[#4A4C40]">
                          {dbReady?.name_en || displayCountryName} ({dbReady?.country_code || countryCode}) ·{' '}
                          {dbReady?.currency_code || currencyCode} · {timeZone} · {dbReady?.phone_prefix || phonePrefix}
                        </p>
                      </div>
                    </div>
                    <span
                      data-testid="readiness-profile-status"
                      className={`text-xs font-semibold ${profileReady ? 'text-[#3B5728]' : 'text-[#8C5E14]'}`}
                    >
                      {profileReady ? 'Saved in database' : 'Not saved yet'}
                    </span>
                  </div>

                  <div className="py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {areasReady ? (
                        <CheckCircle2 size={18} className="text-[#5D6B3C] shrink-0" />
                      ) : (
                        <AlertTriangle size={18} className="text-[#B87D14] shrink-0" />
                      )}
                      <div>
                        <p className="font-semibold text-[#1F2119]">Destinations &amp; regions</p>
                        <p className="text-xs text-[#4A4C40]">
                          {areasCount} saved destination {areasCount === 1 ? 'area' : 'areas'}
                        </p>
                      </div>
                    </div>
                    <span
                      data-testid="readiness-areas-count"
                      className="text-xs font-semibold text-[#3B5728] tabular-nums"
                    >
                      {areasCount} saved
                    </span>
                  </div>

                  <div className="py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {recsReady ? (
                        <CheckCircle2 size={18} className="text-[#5D6B3C] shrink-0" />
                      ) : (
                        <AlertTriangle size={18} className="text-[#B87D14] shrink-0" />
                      )}
                      <div>
                        <p className="font-semibold text-[#1F2119]">Recommendations &amp; mandatory Roots</p>
                        <p
                          data-testid="readiness-roots-detail"
                          className="text-xs text-[#4A4C40]"
                        >
                          {recsTotal} drafts saved · {mandatoryRoots} of 5 mandatory Roots ({rootsCollectionMembers} in Roots collection) · {missingMedia} photos awaiting human approval
                        </p>
                      </div>
                    </div>
                    <span
                      data-testid="readiness-recs-count"
                      className="text-xs font-semibold text-[#1F2119] tabular-nums"
                    >
                      {recsTotal} / 30
                    </span>
                  </div>

                  <div className="py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {teamReady ? (
                        <CheckCircle2 size={18} className="text-[#5D6B3C] shrink-0" />
                      ) : (
                        <AlertTriangle size={18} className="text-[#B87D14] shrink-0" />
                      )}
                      <div>
                        <p className="font-semibold text-[#1F2119]">Country team &amp; access</p>
                        <p
                          data-testid="readiness-team-detail"
                          className="text-xs text-[#4A4C40]"
                        >
                          {activeTeamCount} active
                          {sentInvitesCount > 0 ? ` · ${sentInvitesCount} sent (pending)` : ''}
                          {preparedOnlyCount > 0 ? ` · ${preparedOnlyCount} prepared` : ''}
                          {revokedTeamCount > 0 ? ` · ${revokedTeamCount} revoked` : ''}
                          {' · Public publishing off by default'}
                        </p>
                      </div>
                    </div>
                    <span
                      data-testid="readiness-team-active-badge"
                      className={`text-xs font-semibold tabular-nums ${
                        teamReady ? 'text-[#3B5728]' : 'text-[#8C5E14]'
                      }`}
                    >
                      {activeTeamCount} active
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setStep(5)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#D4CFC3] text-sm font-semibold text-[#2D3025] cursor-pointer"
              >
                Back
              </button>

              <button
                type="button"
                data-testid="wizard-finish-open-workspace-btn"
                disabled={isBusy || !backendCaps.countrySetupRpcReady}
                title={
                  !backendCaps.countrySetupRpcReady
                    ? 'Disabled until Package 2A.3 database functions are deployed'
                    : undefined
                }
                onClick={async () => {
                  if (!backendCaps.countrySetupRpcReady) return;
                  await persistCurrentDraftToServerAndLocal(6);
                  onFinishOpenCountry(countryCode.trim().toUpperCase() as CountryIsoCode);
                }}
                className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Sparkles size={16} />
                <span>
                  {backendCaps.countrySetupRpcReady
                    ? `Save as draft & open ${displayCountryName}`
                    : 'Save draft disabled (backend pending)'}
                </span>
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
