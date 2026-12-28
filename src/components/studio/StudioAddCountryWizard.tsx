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
  Pencil,
  Check,
  X,
  Package,
  ShieldAlert,
  FolderArchive,
} from 'lucide-react';
import { Recommendation } from '../../types';
import { CountryIsoCode } from '../../config/countries';
import { getSupabaseClient } from '../../lib/supabaseClient';
import { loadRecommendations } from '../../lib/recommendationsLoader';
import { StudioCountryScopeResult } from '../../lib/studioCountryScopeService';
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
  CountryPackageExtractionResult,
  CountryPersistedReadinessSummary,
  DEFAULT_UNDEPLOYED_2A3_CAPABILITIES,
  ExtractedPackageRegion,
  InlineRecommendationEditableFields,
  LANGUAGE_OPTIONS,
  PlainEnglishValidationGuidance,
  ResumableWizardCountryEntry,
  Studio2a3BackendCapabilities,
  TIMEZONE_OPTIONS,
  WizardPendingInviteDraft,
  WizardServiceAreaDraft,
  applyInlineRecommendationPatch,
  buildJsonDraftTemplate,
  buildReadyOnlyPatchPayload,
  buildSpreadsheetCsvTemplate,
  countRecommendationsByServiceArea,
  extractRegionsFromCountryPackage,
  formatCountryMediaIssueLabel,
  getCountryFlagEmoji,
  getCountryReadinessSummaryViaSupabase,
  getRecommendationAttentionFlag,
  getStudioCardPreviewMedia,
  inspectDraftRecommendationByKey,
  listCountryServiceAreasViaSupabase,
  loadSavedCountryWizardDrafts,
  mergeExtractedRegionsIntoServiceAreas,
  mergeResumableCountryDrafts,
  parseCsvToCountryDraftV1,
  probeStudio2a3BackendAvailability,
  saveCountryWizardDraft,
  slugifyCountryName,
  slugifyServiceAreaCode,
  summarizeCountryPackagePreflight,
  translateValidationIssueToPlainEnglish,
  triggerBrowserTextDownload,
  upsertCountryDraftSetupViaSupabase,
  upsertManualRecommendationInDraftJson,
  validateCustomCountryMetadata,
} from '../../lib/countryOnboardingSelfService';
import {
  EXCEL_CATEGORY_OPTIONS,
  EXCEL_PHOTO_SOURCE_OPTIONS,
  EXCEL_TRANSPORT_OPTIONS,
  ExcelCellIssue,
  ExcelSourceRowRef,
  buildUniversalCountryExcelWorkbook,
  parseUniversalCountryExcelToDraftV1,
  resolveExcelFieldNameForErrorCode,
  triggerBrowserBinaryDownload,
} from '../../lib/countryExcelTemplate';
import { StudioTeamAccessSection, TeamAccessCountsSummary } from './StudioTeamAccessSection';
import { StudioBulkMediaImportDrawer } from './StudioBulkMediaImportDrawer';
import { STUDIO_NEUTRAL_MEDIA, resolveStudioCountryMedia } from '../../lib/studioCountryMedia';
import { resolveMediaDisplayUrl } from '../../utils/assetHelper';

export interface StudioAddCountryWizardProps {
  isSuperAdmin: boolean;
  isCreator?: boolean;
  activeCountryCode?: CountryIsoCode;
  canManageCountryDrafts?: boolean;
  canApproveMedia?: boolean;
  canManageCountryTeam?: boolean;
  countryScope?: StudioCountryScopeResult | null;
  approvingHumanLabel?: string;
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

export function isWizardRecommendationsReady(
  dbReady: CountryPersistedReadinessSummary | null | undefined
): boolean {
  if (!dbReady) return false;
  return (
    dbReady.recommendations_total >= 30 &&
    dbReady.mandatory_roots_count === 5 &&
    dbReady.roots_collection_member_count === 5 &&
    dbReady.roots_collection_integrity_valid === true
  );
}

export function StudioAddCountryWizard({
  isSuperAdmin,
  isCreator = false,
  activeCountryCode,
  canManageCountryDrafts = false,
  canApproveMedia = false,
  canManageCountryTeam = false,
  countryScope = null,
  approvingHumanLabel = 'Creator',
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

  const initialPreset = useMemo(() => {
    const preferred =
      !isCreator && activeCountryCode ? String(activeCountryCode).trim().toUpperCase() : 'ES';
    return COUNTRY_PRESETS.find((p) => p.code === preferred) || COUNTRY_PRESETS[0];
  }, [isCreator, activeCountryCode]);

  // Step 1: Country details
  const [selectedPresetCode, setSelectedPresetCode] = useState<string>(initialPreset.code);
  const [isCustomCountry, setIsCustomCountry] = useState<boolean>(false);
  const [countryCode, setCountryCode] = useState<string>(
    !isCreator && activeCountryCode ? String(activeCountryCode).trim().toUpperCase() : initialPreset.code
  );
  const [countryNameEn, setCountryNameEn] = useState<string>(initialPreset.nameEn);
  const [countryNameLocal, setCountryNameLocal] = useState<string>(initialPreset.nameLocal);
  const [currencyCode, setCurrencyCode] = useState<string>(initialPreset.currencyCode);
  const [defaultLocale, setDefaultLocale] = useState<string>(initialPreset.defaultLocale);
  const [timeZone, setTimeZone] = useState<string>(initialPreset.timeZone);
  const [phonePrefix, setPhonePrefix] = useState<string>(initialPreset.phonePrefix);
  const [isTestCountry, setIsTestCountry] = useState<boolean>(false);
  const [countryRegisteredInDb, setCountryRegisteredInDb] = useState<boolean>(false);
  const [bounds, setBounds] = useState<
    { minLat: number; maxLat: number; minLng: number; maxLng: number } | undefined
  >(initialPreset.defaultBounds);

  // Governance 1.3 per-country operational authority (fail-closed)
  const normalizedWizardCc = countryCode.trim().toUpperCase();
  const wizardCountryEntry = countryScope?.allowedCountries.find(
    (c) => c.countryCode === normalizedWizardCc
  );
  const isWizardCountryExistingInScope = Boolean(wizardCountryEntry);
  const effectiveCanManageDrafts = countryScope
    ? Boolean(
        isCreator ||
          (wizardCountryEntry && wizardCountryEntry.canManageCountryDrafts === true)
      )
    : Boolean(isCreator || isSuperAdmin || canManageCountryDrafts);
  const effectiveCanApproveMedia = countryScope
    ? Boolean(
        isCreator || (wizardCountryEntry && wizardCountryEntry.canApproveMedia === true)
      )
    : Boolean(isCreator || canApproveMedia);
  const effectiveCanManageTeam = countryScope
    ? Boolean(
        isCreator || (wizardCountryEntry && wizardCountryEntry.canManageCountryTeam === true)
      )
    : Boolean(isCreator || isSuperAdmin || canManageCountryTeam);
  const canSaveStep1Country = countryScope
    ? Boolean(isCreator || (isWizardCountryExistingInScope && effectiveCanManageDrafts))
    : Boolean(isCreator || isSuperAdmin);

  // Step 2: Destinations & service areas (Automated country package upload + manual fallback)
  const [serviceAreas, setServiceAreas] = useState<WizardServiceAreaDraft[]>([]);
  const [persistedAreaCodes, setPersistedAreaCodes] = useState<string[]>([]);
  const [newAreaNameEn, setNewAreaNameEn] = useState('');
  const [newAreaNameLocal, setNewAreaNameLocal] = useState('');
  const [newAreaCodeOverride, setNewAreaCodeOverride] = useState('');
  const [editingAreaCode, setEditingAreaCode] = useState<string | null>(null);
  const [editingAreaNameEn, setEditingAreaNameEn] = useState('');
  const [editingAreaNameLocal, setEditingAreaNameLocal] = useState('');
  const [pendingPackagePreview, setPendingPackagePreview] = useState<{
    fileName: string;
    rawJsonText: string;
    extraction: CountryPackageExtractionResult;
    editableRegions: ExtractedPackageRegion[];
    sourceFormat: 'xlsx' | 'json' | 'csv';
    excelRowMap?: Record<string, ExcelSourceRowRef>;
    excelIssues?: ExcelCellIssue[];
    isIncompleteWorkingFile?: boolean;
  } | null>(null);
  const [step2PackageError, setStep2PackageError] = useState<string | null>(null);
  const [packageLoadedFromStep2, setPackageLoadedFromStep2] = useState(false);

  // Step 3: Recommendations import
  const [importMode, setImportMode] = useState<CountryDraftImportMode>('full_30');
  const [draftJsonText, setDraftJsonText] = useState('');
  const [draftFileName, setDraftFileName] = useState('');
  const [excelRowMapByKey, setExcelRowMapByKey] = useState<Record<string, ExcelSourceRowRef>>({});
  const [excelConversionIssues, setExcelConversionIssues] = useState<ExcelCellIssue[]>([]);
  const [showPasteArea, setShowPasteArea] = useState(false);
  const [previewSummary, setPreviewSummary] = useState<any | null>(null);
  const [previewBlocking, setPreviewBlocking] = useState<PlainEnglishValidationGuidance[]>([]);
  const [previewWarningsCount, setPreviewWarningsCount] = useState(0);
  const [previewValid, setPreviewValid] = useState(false);
  const [confirmSuperAdminImport, setConfirmSuperAdminImport] = useState(false);
  const [importReceipt, setImportReceipt] = useState<any | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [showAllBlockingErrors, setShowAllBlockingErrors] = useState(false);
  const [inlineFixTargetKey, setInlineFixTargetKey] = useState<string | null>(null);
  const [inlineFixDraft, setInlineFixDraft] = useState<InlineRecommendationEditableFields | null>(null);
  const [inlineFixError, setInlineFixError] = useState<string | null>(null);

  // Separate manual place entry & editing (subsequent additions and corrections)
  const [showManualPlaceForm, setShowManualPlaceForm] = useState(false);
  const [manualSelectedKey, setManualSelectedKey] = useState<string>('__NEW__');
  const [manualTitle, setManualTitle] = useState('');
  const [manualCategory, setManualCategory] = useState<string>('History');
  const [manualServiceAreaId, setManualServiceAreaId] = useState('');
  const [manualMandatoryRoots, setManualMandatoryRoots] = useState(false);
  const [manualShortDesc, setManualShortDesc] = useState('');
  const [manualLongDesc, setManualLongDesc] = useState('');
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');
  const [manualOpeningHours, setManualOpeningHours] = useState('');
  const [manualEstimatedCost, setManualEstimatedCost] = useState('');
  const [manualTransport, setManualTransport] = useState('Walking');
  const [manualWebsite, setManualWebsite] = useState('');
  const [manualPhotoUrl, setManualPhotoUrl] = useState('');
  const [manualPhotoSource, setManualPhotoSource] = useState('');
  const [manualPlaceError, setManualPlaceError] = useState<string | null>(null);

  // Step 4: Team & access (stabilised summary — pending invitations never count as active)
  const [pendingInvites, setPendingInvites] = useState<WizardPendingInviteDraft[]>([]);
  const [teamSummary, setTeamSummary] = useState<TeamAccessCountsSummary>({
    active: 0,
    sent: 0,
    prepared: 0,
    revoked: 0,
  });

  // Step 3: Ready-only subset staging (preserves original full working draftJsonText untouched)
  const [stagedReadyPayload, setStagedReadyPayload] = useState<{
    payload: CountryDraftPayloadV1;
    stagedKeys: string[];
    skippedKeys: string[];
  } | null>(null);

  // Step 5 & 6: Private draft preview + Authoritative persisted database readiness summary + Media ZIP drawer
  const [draftPreviewRecs, setDraftPreviewRecs] = useState<Recommendation[]>([]);
  const [resolvedWizardPrivateUrls, setResolvedWizardPrivateUrls] = useState<Record<string, string>>({});
  const [draftPreviewError, setDraftPreviewError] = useState<string | null>(null);
  const [draftPreviewIsOffline, setDraftPreviewIsOffline] = useState<boolean>(false);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [persistedReadiness, setPersistedReadiness] =
    useState<CountryPersistedReadinessSummary | null>(null);
  const [isLoadingReadiness, setIsLoadingReadiness] = useState(false);
  const [showStep6MediaDrawer, setShowStep6MediaDrawer] = useState(false);
  const [backendCaps, setBackendCaps] = useState<Studio2a3BackendCapabilities>(
    DEFAULT_UNDEPLOYED_2A3_CAPABILITIES
  );

  const [banner, setBanner] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const step2PackageInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastAutoValidatedSigRef = useRef<string>('');
  const activeCountryRef = useRef<string>('ES');
  const previewSeqRef = useRef<number>(0);
  const readinessSeqRef = useRef<number>(0);
  const areasSeqRef = useRef<number>(0);

  activeCountryRef.current = countryCode.trim().toUpperCase();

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

  const resetCountryScopedPackageState = () => {
    // Invalidate any in-flight preview, readiness, or area hydration responses from previous country
    previewSeqRef.current += 1;
    readinessSeqRef.current += 1;
    areasSeqRef.current += 1;
    setServiceAreas([]);
    setPersistedAreaCodes([]);
    setPendingPackagePreview(null);
    setStep2PackageError(null);
    setPackageLoadedFromStep2(false);
    setEditingAreaCode(null);
    setDraftJsonText('');
    setDraftFileName('');
    setExcelRowMapByKey({});
    setExcelConversionIssues([]);
    setShowManualPlaceForm(false);
    setManualSelectedKey('__NEW__');
    setManualPlaceError(null);
    setPreviewSummary(null);
    setPreviewBlocking([]);
    setPreviewValid(false);
    setConfirmSuperAdminImport(false);
    setImportReceipt(null);
    setStagedReadyPayload(null);
    setInlineFixTargetKey(null);
    setInlineFixDraft(null);
    setInlineFixError(null);
    setDraftPreviewRecs([]);
    setDraftPreviewError(null);
    setDraftPreviewIsOffline(false);
    setPersistedReadiness(null);
    setShowStep6MediaDrawer(false);
    lastAutoValidatedSigRef.current = '';
  };

  const applyPreset = (code: string) => {
    setBanner(null);
    resetCountryScopedPackageState();
    if (code === '__CUSTOM__') {
      setSelectedPresetCode('__CUSTOM__');
      setIsCustomCountry(true);
      setCountryCode('');
      setCountryNameEn('');
      setCountryNameLocal('');
      setCurrencyCode('EUR');
      setDefaultLocale('en');
      setTimeZone('UTC');
      setPhonePrefix('+1');
      // Default real private draft rather than silently locking future countries as test sandboxes
      setIsTestCountry(false);
      setBounds(undefined);
      setCountryRegisteredInDb(false);
      return;
    }
    const preset = COUNTRY_PRESETS.find((c) => c.code === code);
    if (!preset) return;
    const existingDbEntry = countryScope?.allowedCountries?.find(
      (c) => String(c.countryCode || '').toUpperCase() === preset.code.toUpperCase()
    );
    setSelectedPresetCode(preset.code);
    setIsCustomCountry(false);
    setCountryCode(preset.code);
    setCountryNameEn(preset.nameEn);
    setCountryNameLocal(preset.nameLocal);
    setCurrencyCode(preset.currencyCode);
    setDefaultLocale(preset.defaultLocale);
    setTimeZone(preset.timeZone);
    setPhonePrefix(preset.phonePrefix);
    setIsTestCountry(preset.code === 'ZZ' ? true : Boolean(existingDbEntry?.isTestCountry));
    setBounds(preset.defaultBounds);
    setCountryRegisteredInDb(Boolean(existingDbEntry));
  };

  const handleResumeDraft = async (entry: ResumableWizardCountryEntry) => {
    const targetCc = String(entry.countryCode || '').trim().toUpperCase();
    if (!targetCc) return;
    resetCountryScopedPackageState();
    activeCountryRef.current = targetCc;
    const localDraft = entry.localDraft;
    const presetMatch = COUNTRY_PRESETS.find((c) => c.code === targetCc);
    setSelectedPresetCode(presetMatch ? presetMatch.code : '__CUSTOM__');
    setIsCustomCountry(!presetMatch);
    setCountryCode(targetCc);
    setCountryNameEn(entry.countryNameEn);
    setCountryNameLocal(entry.countryNameLocal);
    setCurrencyCode(entry.currencyCode);
    setDefaultLocale(entry.defaultLocale);
    setTimeZone(entry.timeZone);
    setPhonePrefix(entry.phonePrefix);
    setIsTestCountry(targetCc === 'ZZ' ? true : Boolean(entry.isTestCountry));
    setBounds(localDraft?.bounds || presetMatch?.defaultBounds);
    setServiceAreas(entry.serviceAreas || []);
    setPendingInvites(localDraft?.pendingInvites || []);
    if (localDraft?.workingPackageJson) {
      setDraftJsonText(localDraft.workingPackageJson);
      setDraftFileName(localDraft.workingPackageFileName || `${targetCc}_working_draft.xlsx`);
      setPackageLoadedFromStep2(true);
      if (localDraft.workingExcelRowMap) {
        setExcelRowMapByKey(localDraft.workingExcelRowMap);
      }
      try {
        const parsed = JSON.parse(localDraft.workingPackageJson);
        const count = Array.isArray(parsed?.recommendations) ? parsed.recommendations.length : 0;
        setImportMode(count === 30 ? 'full_30' : 'patch_draft');
      } catch {
        // keep default
      }
    }
    setCountryRegisteredInDb(entry.source !== 'local_only');
    setStep(Math.min(6, Math.max(1, entry.currentStep || 1)));
    setBanner({
      type: 'info',
      text: localDraft?.workingPackageJson
        ? `Resumed saved draft and working package (${localDraft.workingPackageFileName || 'draft'}) for ${entry.countryNameEn} (${targetCc}).`
        : entry.source === 'database'
          ? `Resumed authorized database draft for ${entry.countryNameEn} (${targetCc}).`
          : `Resumed saved draft for ${entry.countryNameEn} (${targetCc}).`,
    });

    // Hydrate authoritative service areas from server with stale-request guard
    const reqSeq = ++areasSeqRef.current;
    const supabase = getSupabaseClient();
    if (supabase && backendCaps.countrySetupRpcReady) {
      const liveAreas = await listCountryServiceAreasViaSupabase(supabase as any, targetCc);
      if (reqSeq !== areasSeqRef.current || activeCountryRef.current !== targetCc) return;
      if (liveAreas.success && liveAreas.serviceAreas.length > 0) {
        setServiceAreas(liveAreas.serviceAreas);
        setPersistedAreaCodes(liveAreas.serviceAreas.map((a) => a.code.toLowerCase()));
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
    const metaCheck = validateCustomCountryMetadata({
      code: countryCode,
      nameEn: countryNameEn,
      currencyCode,
      defaultLocale,
      timeZone,
      phonePrefix,
      isTestCountry: countryCode.trim().toUpperCase() === 'ZZ' ? true : isTestCountry,
    });
    if (!metaCheck.valid || !metaCheck.normalized) {
      setBanner({
        type: 'error',
        text: metaCheck.error || 'Verify country details before saving your draft.',
      });
      return false;
    }
    const cleanCode = metaCheck.normalized.code;
    const cleanName = metaCheck.normalized.nameEn;
    const cleanCurrency = metaCheck.normalized.currencyCode;
    const cleanLocale = metaCheck.normalized.defaultLocale;
    const cleanTimeZone = metaCheck.normalized.timeZone;
    const cleanPhonePrefix = metaCheck.normalized.phonePrefix;
    const cleanIsTestCountry = metaCheck.normalized.isTestCountry;

    const effectiveAreas = areasOverride ?? serviceAreas;
    const draftObj: CountryOnboardingWizardDraft = {
      countryCode: cleanCode,
      countryNameEn: cleanName,
      countryNameLocal: countryNameLocal.trim() || cleanName,
      currencyCode: cleanCurrency,
      defaultLocale: cleanLocale,
      timeZone: cleanTimeZone,
      phonePrefix: cleanPhonePrefix,
      isTestCountry: cleanIsTestCountry,
      currentStep: targetStep,
      serviceAreas: effectiveAreas,
      pendingInvites,
      savedAt: new Date().toISOString(),
      bounds,
      workingPackageJson: draftJsonText.trim() ? draftJsonText : undefined,
      workingPackageFileName: draftFileName || undefined,
      workingExcelRowMap:
        Object.keys(excelRowMapByKey).length > 0 ? excelRowMapByKey : undefined,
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
          slug: slugifyCountryName(cleanName, cleanCode),
          name_en: cleanName,
          name_local: countryNameLocal.trim() || cleanName,
          currency_code: cleanCurrency,
          phone_prefix: cleanPhonePrefix,
          default_locale: cleanLocale,
          is_test_country: cleanIsTestCountry,
          config: {
            brandTitle: `IDEMO ${cleanName}`,
            timeZone: cleanTimeZone,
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
        setPersistedAreaCodes(syncedAreas.map((a) => a.code.toLowerCase()));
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
    } catch (err: any) {
      setBanner({
        type: 'error',
        text: err?.message || 'Could not save country draft.',
      });
      return false;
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
    if (serviceAreas.some((a) => a.code.toLowerCase() === code)) {
      setBanner({
        type: 'error',
        text: `A destination area with code “${code}” already exists.`,
      });
      return;
    }
    if (serviceAreas.some((a) => a.name_en.trim().toLowerCase() === cleanName.toLowerCase())) {
      setBanner({
        type: 'error',
        text: `A destination area named “${cleanName}” already exists. Use a distinct region name.`,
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

  const handleStartEditArea = (area: WizardServiceAreaDraft) => {
    setEditingAreaCode(area.code);
    setEditingAreaNameEn(area.name_en);
    setEditingAreaNameLocal(area.name_sr || area.name_en);
    setBanner(null);
  };

  const handleSaveEditArea = () => {
    if (!editingAreaCode) return;
    const cleanName = editingAreaNameEn.trim();
    if (!cleanName) {
      setBanner({ type: 'error', text: 'Region name cannot be empty.' });
      return;
    }
    const duplicateName = serviceAreas.some(
      (a) =>
        a.code !== editingAreaCode &&
        a.name_en.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicateName) {
      setBanner({
        type: 'error',
        text: `Another region is already named “${cleanName}”. Use a unique region name.`,
      });
      return;
    }
    setServiceAreas((prev) =>
      prev.map((a) =>
        a.code === editingAreaCode
          ? {
              ...a,
              name_en: cleanName,
              name_sr: editingAreaNameLocal.trim() || cleanName,
            }
          : a
      )
    );
    setEditingAreaCode(null);
    setBanner({
      type: 'success',
      text: `Updated region display name while preserving reference ${editingAreaCode}.`,
    });
  };

  const handleDownloadUniversalExcel = (includeCurrentDraft = false) => {
    let existingDraftPayload: CountryDraftPayloadV1 | null = null;
    if (includeCurrentDraft && draftJsonText.trim()) {
      try {
        const parsed = JSON.parse(draftJsonText);
        if (parsed && typeof parsed === 'object' && Array.isArray(parsed.recommendations)) {
          existingDraftPayload = parsed as CountryDraftPayloadV1;
        }
      } catch {
        existingDraftPayload = null;
      }
    }
    const preset = COUNTRY_PRESETS.find((c) => c.code === countryCode.trim().toUpperCase());
    const bytes = buildUniversalCountryExcelWorkbook({
      countryCode: countryCode.trim().toUpperCase() || 'ES',
      countryNameEn: displayCountryName,
      countryNameLocal: countryNameLocal.trim() || displayCountryName,
      currencyCode,
      defaultLocale,
      timeZone,
      phonePrefix,
      capitalName: preset?.capitalName || serviceAreas[0]?.name_en || `${displayCountryName} Capital`,
      bounds,
      serviceAreas,
      existingDraftPayload,
    });
    const cleanCc = countryCode.trim().toUpperCase() || 'COUNTRY';
    const filename = includeCurrentDraft
      ? `IDEMO_${cleanCc}_Working_Draft.xlsx`
      : `IDEMO_${cleanCc}_Country_Template.xlsx`;
    triggerBrowserBinaryDownload(filename, bytes);
    setBanner({
      type: 'info',
      text: includeCurrentDraft
        ? `Downloaded working Excel copy (${filename}). You can edit offline and upload again anytime.`
        : `Downloaded standardized 5-sheet Excel template (${filename}) pre-filled for ${displayCountryName}.`,
    });
  };

  const handleUploadCountryPackageInStep2 = (file: File | undefined) => {
    if (!file) return;
    setStep2PackageError(null);
    setBanner(null);

    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith('.xlsx')) {
      const reader = new FileReader();
      reader.onload = () => {
        const buf = reader.result instanceof ArrayBuffer ? reader.result : null;
        if (!buf) {
          setStep2PackageError('Could not read the selected Excel (.xlsx) file.');
          return;
        }
        const parsedExcel = parseUniversalCountryExcelToDraftV1(buf, countryCode, serviceAreas);
        if (!parsedExcel.ok || !parsedExcel.payloadJsonText) {
          setPendingPackagePreview(null);
          setStep2PackageError(
            parsedExcel.error ||
              'Could not convert this Excel file. Download the IDEMO Universal Excel template and try again.'
          );
          return;
        }
        const extraction = extractRegionsFromCountryPackage(
          parsedExcel.payloadJsonText,
          countryCode,
          serviceAreas
        );
        if (!extraction.ok) {
          setPendingPackagePreview(null);
          setStep2PackageError(
            extraction.error || 'Could not extract regions from the uploaded Excel workbook.'
          );
          return;
        }
        setPendingPackagePreview({
          fileName: file.name,
          rawJsonText: parsedExcel.payloadJsonText,
          extraction,
          editableRegions: extraction.regions.map((r) => ({ ...r })),
          sourceFormat: 'xlsx',
          excelRowMap: parsedExcel.rowMapByKey,
          excelIssues: parsedExcel.issues,
          isIncompleteWorkingFile: parsedExcel.isIncompleteWorkingFile,
        });
      };
      reader.readAsArrayBuffer(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const rawText = typeof reader.result === 'string' ? reader.result : '';
      let normalizedJsonText = rawText;
      let sourceFormat: 'json' | 'csv' = 'json';
      if (lowerName.endsWith('.csv')) {
        try {
          const converted = parseCsvToCountryDraftV1(rawText, countryCode);
          normalizedJsonText = JSON.stringify(converted, null, 2);
          sourceFormat = 'csv';
        } catch (err: any) {
          setPendingPackagePreview(null);
          setStep2PackageError(err?.message || 'Could not read CSV file.');
          return;
        }
      }
      const extraction = extractRegionsFromCountryPackage(
        normalizedJsonText,
        countryCode,
        serviceAreas
      );
      if (!extraction.ok) {
        setPendingPackagePreview(null);
        setStep2PackageError(
          extraction.error ||
            'Could not read this country package. Upload an IDEMO Excel (.xlsx), JSON, or CSV file.'
        );
        return;
      }
      setPendingPackagePreview({
        fileName: file.name,
        rawJsonText: normalizedJsonText,
        extraction,
        editableRegions: extraction.regions.map((r) => ({ ...r })),
        sourceFormat,
      });
    };
    reader.readAsText(file);
  };

  const applyPendingStep2PackageToDraft = (): WizardServiceAreaDraft[] | null => {
    if (!pendingPackagePreview) return null;

    // Validate unique non-empty English names before applying to avoid DB UNIQUE conflicts
    const seenNames = new Set<string>();
    for (const reg of pendingPackagePreview.editableRegions) {
      const cleanName = reg.name_en.trim();
      if (!cleanName) {
        setStep2PackageError(`Please enter a region name for ${reg.code} before applying.`);
        return null;
      }
      const lowerName = cleanName.toLowerCase();
      if (seenNames.has(lowerName)) {
        setStep2PackageError(
          `Duplicate region name “${cleanName}” found in preview. Give each region a distinct name.`
        );
        return null;
      }
      seenNames.add(lowerName);
    }

    const mergedAreas = mergeExtractedRegionsIntoServiceAreas(
      serviceAreas,
      pendingPackagePreview.editableRegions
    );
    setServiceAreas(mergedAreas);
    setDraftJsonText(pendingPackagePreview.rawJsonText);
    setDraftFileName(pendingPackagePreview.fileName);
    setExcelRowMapByKey(pendingPackagePreview.excelRowMap || {});
    setExcelConversionIssues(pendingPackagePreview.excelIssues || []);
    setPackageLoadedFromStep2(true);
    setImportMode(
      pendingPackagePreview.extraction.totalRecommendations === 30 ? 'full_30' : 'patch_draft'
    );
    setPreviewSummary(null);
    setPreviewBlocking([]);
    setPreviewValid(false);
    setConfirmSuperAdminImport(false);
    setImportReceipt(null);
    setInlineFixTargetKey(null);
    setInlineFixDraft(null);
    setInlineFixError(null);
    lastAutoValidatedSigRef.current = '';
    const wasIncomplete = Boolean(pendingPackagePreview.isIncompleteWorkingFile);
    const regionsCount = pendingPackagePreview.extraction.regions.length;
    const totalRecs = pendingPackagePreview.extraction.totalRecommendations;
    const loadedName = pendingPackagePreview.fileName;
    setPendingPackagePreview(null);
    setStep2PackageError(null);
    setBanner({
      type: wasIncomplete ? 'info' : 'success',
      text: wasIncomplete
        ? `Loaded working file ${loadedName} (${regionsCount} regions · ${totalRecs} places). You can save draft & resume anytime, or continue to Step 3 to see exact worksheet/row fixes.`
        : `Loaded ${regionsCount} regions and ${totalRecs} recommendations from ${loadedName}. Continue to Step 3 — no second upload required.`,
    });
    return mergedAreas;
  };

  const handleUploadRecommendationFile = (file: File | undefined) => {
    if (!file) return;
    setBanner(null);
    setPreviewSummary(null);
    setPreviewBlocking([]);
    setPreviewValid(false);
    setConfirmSuperAdminImport(false);
    setImportReceipt(null);
    setInlineFixTargetKey(null);
    setInlineFixDraft(null);
    setInlineFixError(null);
    setPackageLoadedFromStep2(false);
    setExcelRowMapByKey({});
    setExcelConversionIssues([]);
    lastAutoValidatedSigRef.current = '';

    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith('.xlsx')) {
      const reader = new FileReader();
      reader.onload = () => {
        const buf = reader.result instanceof ArrayBuffer ? reader.result : null;
        if (!buf) {
          setBanner({ type: 'error', text: 'Could not read the selected Excel (.xlsx) file.' });
          return;
        }
        const parsedExcel = parseUniversalCountryExcelToDraftV1(buf, countryCode, serviceAreas);
        if (!parsedExcel.ok || !parsedExcel.payloadJsonText) {
          setBanner({
            type: 'error',
            text:
              parsedExcel.error ||
              'Could not convert that Excel file. Download the IDEMO Universal Excel template and try again.',
          });
          if (parsedExcel.issues.length > 0) {
            setPreviewBlocking(
              parsedExcel.issues.map((iss) => ({
                rawCode: iss.code,
                itemKey: iss.itemKey,
                headline: iss.headline,
                fixInstruction: iss.fixInstruction,
                worksheet: iss.worksheet,
                row: iss.row,
                field: iss.field,
              }))
            );
          }
          return;
        }
        setDraftJsonText(parsedExcel.payloadJsonText);
        setDraftFileName(file.name);
        setExcelRowMapByKey(parsedExcel.rowMapByKey);
        setExcelConversionIssues(parsedExcel.issues);
        if (parsedExcel.filledRowsCount < 30 && parsedExcel.filledRowsCount > 0 && importMode === 'full_30') {
          // Keep full_30 if user explicitly wants 30-item check so missing count is flagged accurately
        }
        setBanner({
          type: parsedExcel.isIncompleteWorkingFile ? 'info' : 'success',
          text: parsedExcel.isIncompleteWorkingFile
            ? `Converted working Excel file ${file.name} (${parsedExcel.filledRowsCount} places). Click Validate & preview to review exact worksheet/row checks, or Save draft to resume later.`
            : `Converted Excel workbook ${file.name} (${parsedExcel.filledRowsCount} places, ${parsedExcel.derivedRegionsCount} regions) into IDEMO-country-draft-v1.`,
        });
      };
      reader.readAsArrayBuffer(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const rawText = typeof reader.result === 'string' ? reader.result : '';
      try {
        if (lowerName.endsWith('.csv')) {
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

  const enrichGuidanceWithExcelLocation = (
    item: PlainEnglishValidationGuidance
  ): PlainEnglishValidationGuidance => {
    if (item.worksheet) return item;
    if (item.itemKey && excelRowMapByKey[item.itemKey]) {
      const ref = excelRowMapByKey[item.itemKey];
      return {
        ...item,
        worksheet: ref.worksheet,
        row: ref.row,
        field: resolveExcelFieldNameForErrorCode(item.rawCode),
      };
    }
    return item;
  };

  const handleValidateAndPreviewImport = async (jsonOverride?: string) => {
    const activeJson = jsonOverride !== undefined ? jsonOverride : draftJsonText;
    setBanner(null);
    setPreviewBlocking([]);
    setPreviewSummary(null);
    setPreviewValid(false);
    setConfirmSuperAdminImport(false);
    setImportReceipt(null);
    setStagedReadyPayload(null);

    if (!activeJson.trim()) {
      setPreviewBlocking([
        {
          rawCode: 'EMPTY_FILE',
          headline: 'No recommendations file selected yet.',
          fixInstruction: 'Upload an Excel (.xlsx), JSON, or CSV package, or add places manually below.',
        },
      ]);
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(activeJson);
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
      enrichGuidanceWithExcelLocation(translateValidationIssueToPlainEnglish(e))
    );

    // Check duplicate place titles dynamically against activeJson so inline fixes clear them immediately
    const duplicateTitleBlockers: PlainEnglishValidationGuidance[] = [];
    const recsArr = Array.isArray((parsed as any)?.recommendations)
      ? ((parsed as any).recommendations as any[])
      : [];
    const seenTitleFirstRow = new Map<string, string>();
    for (const r of recsArr) {
      const k = String(r?.key || '').trim();
      const t = String(r?.translations?.en?.title || '').trim();
      if (!t) continue;
      const lowerT = t.toLowerCase();
      if (seenTitleFirstRow.has(lowerT)) {
        const ref = k ? excelRowMapByKey[k] : undefined;
        duplicateTitleBlockers.push({
          rawCode: 'DUPLICATE_PLACE_NAME',
          itemKey: k || undefined,
          worksheet: ref?.worksheet,
          row: ref?.row,
          field: ref ? 'Place Name (English) · Column C' : undefined,
          headline: `Place ${k || t} duplicates "${t}" (already used by ${seenTitleFirstRow.get(lowerT)}).`,
          fixInstruction: 'Give each place a distinct name or remove the duplicate entry before importing.',
        });
      } else {
        seenTitleFirstRow.set(lowerT, k || t);
      }
    }

    // Carry any workbook-level region duplicate errors from Excel if still unresolved
    const extraExcelIssues = excelConversionIssues
      .filter((iss) => iss.code === 'DUPLICATE_REGION_NAME')
      .map<PlainEnglishValidationGuidance>((iss) => ({
        rawCode: iss.code,
        itemKey: iss.itemKey,
        worksheet: iss.worksheet,
        row: iss.row,
        field: iss.field,
        headline: iss.headline,
        fixInstruction: iss.fixInstruction,
      }));

    const preMerged = [...localTranslated, ...duplicateTitleBlockers, ...extraExcelIssues];

    const supabase = getSupabaseClient();
    if (!supabase || !backendCaps.draftImportRpcReady) {
      setPreviewBlocking(preMerged);
      setPreviewValid(localRes.valid && preMerged.length === 0);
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
        enrichGuidanceWithExcelLocation(translateValidationIssueToPlainEnglish(e))
      );
      if (srv?.error && serverTranslated.length === 0) {
        serverTranslated.push(
          translateValidationIssueToPlainEnglish({ code: srv.error, message: srv.error })
        );
      }

      const merged = [...preMerged];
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

  const handleSelectManualPlaceKey = (targetKey: string) => {
    setManualSelectedKey(targetKey);
    setManualPlaceError(null);
    if (targetKey === '__NEW__') {
      setManualTitle('');
      setManualCategory('History');
      setManualServiceAreaId(serviceAreas[0]?.code || '');
      setManualMandatoryRoots(false);
      setManualShortDesc('');
      setManualLongDesc('');
      setManualLat('');
      setManualLng('');
      setManualOpeningHours('');
      setManualEstimatedCost('');
      setManualTransport('Walking');
      setManualWebsite('');
      setManualPhotoUrl('');
      setManualPhotoSource('');
      return;
    }
    try {
      const parsed = JSON.parse(draftJsonText);
      const found = Array.isArray(parsed?.recommendations)
        ? parsed.recommendations.find((r: any) => String(r?.key || '').trim() === targetKey)
        : null;
      if (!found) return;
      const en = found.translations?.en || {};
      const firstMedia = Array.isArray(found.media) && found.media[0] ? found.media[0] : null;
      setManualTitle(String(en.title ?? ''));
      setManualCategory(String(found.category ?? 'History'));
      setManualServiceAreaId(String(found.serviceAreaId ?? serviceAreas[0]?.code ?? ''));
      setManualMandatoryRoots(found.mandatoryRoots === true);
      setManualShortDesc(String(en.shortDescription ?? ''));
      setManualLongDesc(String(en.longDescription ?? ''));
      setManualLat(
        typeof found.coordinates?.lat === 'number' ? String(found.coordinates.lat) : ''
      );
      setManualLng(
        typeof found.coordinates?.lng === 'number' ? String(found.coordinates.lng) : ''
      );
      setManualOpeningHours(String(found.practicalInfo?.opening_hours ?? ''));
      setManualEstimatedCost(String(found.estimatedCost ?? ''));
      setManualTransport(String(found.preferredTransport ?? 'Walking'));
      setManualWebsite(String(found.practicalInfo?.website ?? ''));
      setManualPhotoUrl(String(firstMedia?.url ?? ''));
      setManualPhotoSource(String(firstMedia?.acquisitionMethod ?? ''));
    } catch {
      setManualPlaceError('Could not load that place from the current draft.');
    }
  };

  const handleSaveManualPlaceToDraft = async () => {
    setManualPlaceError(null);
    const res = upsertManualRecommendationInDraftJson(draftJsonText, countryCode, {
      key: manualSelectedKey === '__NEW__' ? undefined : manualSelectedKey,
      title: manualTitle,
      shortDescription: manualShortDesc,
      longDescription: manualLongDesc,
      category: manualCategory,
      serviceAreaId: manualServiceAreaId,
      mandatoryRoots: manualMandatoryRoots,
      lat: manualLat,
      lng: manualLng,
      openingHours: manualOpeningHours,
      estimatedCost: manualEstimatedCost,
      preferredTransport: manualTransport,
      website: manualWebsite,
      suggestedPhotoUrl: manualPhotoUrl,
      suggestedPhotoSource: manualPhotoSource,
    });
    if (!res.ok || !res.updatedJson) {
      setManualPlaceError(res.error || 'Could not save place to draft.');
      return;
    }

    setDraftJsonText(res.updatedJson);
    if (!draftFileName) {
      setDraftFileName(`${countryCode}_manual_draft.json`);
    }
    // Automatically use patch_draft when adding/editing fewer than 30 items manually
    try {
      const parsed = JSON.parse(res.updatedJson);
      const count = Array.isArray(parsed?.recommendations) ? parsed.recommendations.length : 0;
      if (count > 0 && count < 30 && importMode === 'full_30') {
        setImportMode('patch_draft');
      }
    } catch {
      // ignore
    }

    lastAutoValidatedSigRef.current = `${countryCode}:${importMode}:${res.updatedJson.length}:${res.updatedJson.slice(0, 64)}`;
    setBanner({
      type: 'success',
      text:
        res.action === 'updated'
          ? `Updated ${res.key} in your draft package. Re-running validation now.`
          : `Added ${res.key} to your draft package. Re-running validation now.`,
    });
    if (res.key) {
      setManualSelectedKey(res.key);
    }
    await handleValidateAndPreviewImport(res.updatedJson);
  };

  const handleOpenInlineFix = (itemKey: string) => {
    setInlineFixError(null);
    const inspected = inspectDraftRecommendationByKey(draftJsonText, itemKey);
    if (!inspected) {
      setInlineFixError(`Could not open inline editor for ${itemKey}.`);
      return;
    }
    setInlineFixTargetKey(itemKey);
    setInlineFixDraft(inspected);
  };

  const handleSaveInlineFixAndRevalidate = async (options?: {
    stripForbiddenFields?: boolean;
    removeInvalidMediaCandidates?: boolean;
  }) => {
    if (!inlineFixTargetKey || !inlineFixDraft) return;
    setInlineFixError(null);

    const res = applyInlineRecommendationPatch(draftJsonText, inlineFixTargetKey, {
      key: inlineFixDraft.key,
      title: inlineFixDraft.title,
      shortDescription: inlineFixDraft.shortDescription,
      category: inlineFixDraft.category,
      serviceAreaId: inlineFixDraft.serviceAreaId,
      mandatoryRoots: inlineFixDraft.mandatoryRoots,
      lat: inlineFixDraft.lat,
      lng: inlineFixDraft.lng,
      stripForbiddenFields: options?.stripForbiddenFields,
      removeInvalidMediaCandidates: options?.removeInvalidMediaCandidates,
    });

    if (!res.ok || !res.updatedJson) {
      setInlineFixError(res.error || 'Could not apply inline correction.');
      return;
    }

    setDraftJsonText(res.updatedJson);
    setInlineFixTargetKey(null);
    setInlineFixDraft(null);
    lastAutoValidatedSigRef.current = `${countryCode}:${importMode}:${res.updatedJson.length}:${res.updatedJson.slice(0, 64)}`;
    await handleValidateAndPreviewImport(res.updatedJson);
  };

  const handlePreviewReadyOnlySubset = async () => {
    const cc = countryCode.trim().toUpperCase();
    const knownAreaCodes =
      persistedAreaCodes.length > 0
        ? persistedAreaCodes
        : serviceAreas.map((a) => a.code.toLowerCase());
    const subsetRes = buildReadyOnlyPatchPayload(draftJsonText, cc, knownAreaCodes);
    if (!subsetRes.ok || !subsetRes.payload) {
      setBanner({
        type: 'error',
        text: subsetRes.error || 'Could not build ready-only subset from the working file.',
      });
      return;
    }

    setBanner(null);
    setImportReceipt(null);
    setConfirmSuperAdminImport(false);
    setPreviewValid(false);
    setPreviewBlocking([]);
    setPreviewSummary(null);
    setImportMode('patch_draft');
    setStagedReadyPayload({
      payload: subsetRes.payload,
      stagedKeys: subsetRes.stagedKeys,
      skippedKeys: subsetRes.skippedKeys,
    });

    const supabase = getSupabaseClient();
    if (!supabase || !backendCaps.draftImportRpcReady) {
      const localCheck = validateCountryDraftV1Locally(cc, subsetRes.payload, 'patch_draft');
      setPreviewSummary({
        total: localCheck.total,
        roots_count: localCheck.rootsCount,
        to_create: localCheck.total,
        to_update: 0,
      });
      setPreviewWarningsCount(localCheck.reviewWarnings.length);
      setPreviewValid(localCheck.valid);
      return;
    }

    setIsBusy(true);
    try {
      const srv = await previewCountryDraftImportViaSupabase(
        supabase as any,
        cc,
        subsetRes.payload,
        'patch_draft'
      );
      const serverTranslated = (srv?.blocking_errors || []).map((e: any) =>
        enrichGuidanceWithExcelLocation(translateValidationIssueToPlainEnglish(e))
      );
      if (srv?.error && serverTranslated.length === 0) {
        serverTranslated.push(
          translateValidationIssueToPlainEnglish({ code: srv.error, message: srv.error })
        );
      }
      setPreviewBlocking(serverTranslated);
      setPreviewSummary(
        srv?.summary || {
          total: subsetRes.stagedKeys.length,
          roots_count: subsetRes.preflight.readyMandatoryRoots,
          to_create: 0,
          to_update: 0,
        }
      );
      setPreviewWarningsCount(srv?.review_warnings?.length ?? 0);
      const ok = Boolean(srv?.valid && serverTranslated.length === 0);
      setPreviewValid(ok);
      if (ok) {
        setBanner({
          type: 'info',
          text: `Prepared ${subsetRes.stagedKeys.length} ready place(s) for private draft import (${subsetRes.skippedKeys.length} incomplete place(s) held safely in your full working file). Review create/update counts and confirm below.`,
        });
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleApplyDraftImport = async () => {
    if (
      !effectiveCanManageDrafts ||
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
      const effectivePayload = stagedReadyPayload
        ? stagedReadyPayload.payload
        : (JSON.parse(draftJsonText) as CountryDraftPayloadV1);
      const effectiveMode: CountryDraftImportMode = stagedReadyPayload ? 'patch_draft' : importMode;
      const res = await applyCountryDraftImportViaSupabase(
        supabase as any,
        cc,
        effectivePayload,
        effectiveMode
      );
      if (!res?.success || !res?.applied) {
        const errInfo = translateValidationIssueToPlainEnglish({
          code: res?.error || 'IMPORT_FAILED',
          message: res?.error,
        });
        setBanner({ type: 'error', text: `${errInfo.headline} ${errInfo.fixInstruction}` });
        return;
      }
      const heldCount = stagedReadyPayload?.skippedKeys.length ?? 0;
      setImportReceipt(res);
      setConfirmSuperAdminImport(false);
      setStagedReadyPayload(null);
      await handleLoadVisitorDraftPreview(cc);
      await onCountryCreatedOrUpdated?.(cc as CountryIsoCode);
      setBanner({
        type: 'success',
        text:
          heldCount > 0
            ? `Imported ${res.created ?? 0} new and updated ${res.updated ?? 0} ready draft places for ${countryNameEn}. ${heldCount} incomplete place(s) remain untouched in your working file.`
            : `Imported ${res.created ?? 0} new and updated ${res.updated ?? 0} draft places for ${countryNameEn}. All items remain private drafts.`,
      });
    } finally {
      setIsBusy(false);
    }
  };

  const refreshPersistedReadiness = useCallback(
    async (codeOverride?: string) => {
      const reqSeq = ++readinessSeqRef.current;
      if (!backendCaps.readinessRpcReady) {
        setPersistedReadiness(null);
        return;
      }
      const cc = (codeOverride || countryCode).trim().toUpperCase();
      if (!cc) return;
      const supabase = getSupabaseClient();
      if (!supabase) {
        setPersistedReadiness(null);
        return;
      }
      setIsLoadingReadiness(true);
      try {
        const summary = await getCountryReadinessSummaryViaSupabase(supabase as any, cc);
        if (reqSeq !== readinessSeqRef.current || activeCountryRef.current !== cc) return;
        setPersistedReadiness(summary ?? null);
      } finally {
        if (reqSeq === readinessSeqRef.current) {
          setIsLoadingReadiness(false);
        }
      }
    },
    [countryCode, backendCaps.readinessRpcReady]
  );

  const handleLoadVisitorDraftPreview = async (codeOverride?: string) => {
    const cc = (codeOverride || countryCode).trim().toUpperCase();
    if (!cc) return;
    const reqSeq = ++previewSeqRef.current;
    setIsLoadingPreview(true);
    setDraftPreviewError(null);
    setDraftPreviewIsOffline(false);
    try {
      const [res] = await Promise.all([
        loadRecommendations({
          includeDraftsForCountryCode: cc as CountryIsoCode,
        }),
        refreshPersistedReadiness(cc),
      ]);
      if (reqSeq !== previewSeqRef.current || activeCountryRef.current !== cc) {
        return;
      }
      const rawLoaded = Array.isArray(res?.data) ? res.data : [];
      // Belt-and-suspenders client country equality filter: zero foreign cards may ever render in Step 5
      const strictlyScoped = rawLoaded.filter(
        (r) => String(r?.countryCode || '').trim().toUpperCase() === cc
      );
      const isOfflineErr = Boolean(
        res?.error && /OFFLINE|NETWORK|UNCONFIGURED|UNAVAILABLE/i.test(res.error)
      );
      setDraftPreviewRecs(strictlyScoped);
      setDraftPreviewError(res?.error || null);
      setDraftPreviewIsOffline(isOfflineErr);
      onDraftCatalogLoaded?.(cc as CountryIsoCode, strictlyScoped);
    } finally {
      if (reqSeq === previewSeqRef.current) {
        setIsLoadingPreview(false);
      }
    }
  };

  useEffect(() => {
    const cc = countryCode.trim().toUpperCase();
    if (step === 2 && cc && backendCaps.countrySetupRpcReady) {
      const reqSeq = ++areasSeqRef.current;
      const supabase = getSupabaseClient();
      if (supabase) {
        void listCountryServiceAreasViaSupabase(supabase as any, cc).then((res) => {
          if (reqSeq !== areasSeqRef.current || activeCountryRef.current !== cc) return;
          if (res.success && res.serviceAreas.length > 0) {
            setPersistedAreaCodes(res.serviceAreas.map((a) => a.code.toLowerCase()));
            setServiceAreas((prev) => {
              if (prev.length === 0) return res.serviceAreas;
              const existingLower = new Set(prev.map((a) => a.code.toLowerCase()));
              const missing = res.serviceAreas.filter((a) => !existingLower.has(a.code.toLowerCase()));
              return missing.length > 0
                ? [
                    ...res.serviceAreas,
                    ...prev.filter(
                      (p) => !res.serviceAreas.some((r) => r.code.toLowerCase() === p.code.toLowerCase())
                    ),
                  ]
                : prev;
            });
          }
        });
      }
    } else if (step === 3 && packageLoadedFromStep2 && draftJsonText.trim()) {
      const sig = `${cc}:${importMode}:${draftJsonText.length}:${draftJsonText.slice(0, 64)}`;
      if (lastAutoValidatedSigRef.current !== sig) {
        lastAutoValidatedSigRef.current = sig;
        void handleValidateAndPreviewImport(draftJsonText);
      }
    } else if (step === 5 && cc) {
      void handleLoadVisitorDraftPreview(cc);
    } else if (step === 6 && cc) {
      void refreshPersistedReadiness(cc);
      // Hydrate strictly country-scoped saved recs for in-wizard Media ZIP matching if not yet loaded
      if (draftPreviewRecs.length === 0) {
        void handleLoadVisitorDraftPreview(cc);
      }
    }
  }, [step, countryCode, packageLoadedFromStep2, importMode, backendCaps.countrySetupRpcReady, refreshPersistedReadiness]);

  // Resolve authenticated private storage signed URLs for approved draft preview cards in Step 5
  useEffect(() => {
    let cancelled = false;
    const paths = new Set<string>();
    draftPreviewRecs.slice(0, 6).forEach((rec) => {
      const preview = getStudioCardPreviewMedia(rec as any, countryCode);
      if (preview.privateStoragePath && !resolvedWizardPrivateUrls[preview.privateStoragePath]) {
        paths.add(preview.privateStoragePath);
      }
    });
    if (paths.size === 0) return;

    Promise.allSettled(
      Array.from(paths).map(async (storagePath) => ({
        storagePath,
        signedUrl: await resolveMediaDisplayUrl(storagePath, 3600),
      }))
    ).then((results) => {
      if (cancelled) return;
      const updates: Record<string, string> = {};
      results.forEach((res) => {
        if (res.status === 'fulfilled' && res.value.signedUrl) {
          updates[res.value.storagePath] = res.value.signedUrl;
        }
      });
      if (Object.keys(updates).length > 0) {
        setResolvedWizardPrivateUrls((prev) => ({ ...prev, ...updates }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [draftPreviewRecs, countryCode, resolvedWizardPrivateUrls]);

  const parsedPreviewItems = useMemo(() => {
    if (!draftJsonText.trim()) return [];
    try {
      const obj = JSON.parse(draftJsonText);
      return Array.isArray(obj?.recommendations) ? obj.recommendations : [];
    } catch {
      return [];
    }
  }, [draftJsonText]);

  const packagePreflight = useMemo(() => {
    if (!draftJsonText.trim()) return null;
    const knownAreaCodes =
      persistedAreaCodes.length > 0
        ? persistedAreaCodes
        : serviceAreas.map((a) => a.code.toLowerCase());
    const extraCodes = excelConversionIssues
      .filter((iss) => iss.code === 'DUPLICATE_REGION_NAME')
      .map((iss) => ({ code: iss.code, itemKey: iss.itemKey, message: iss.headline }));
    return summarizeCountryPackagePreflight(draftJsonText, countryCode, knownAreaCodes, extraCodes);
  }, [draftJsonText, countryCode, persistedAreaCodes, serviceAreas, excelConversionIssues]);

  const recCountsByServiceArea = useMemo(
    () => countRecommendationsByServiceArea(draftJsonText),
    [draftJsonText]
  );

  const recTitleByKey = useMemo(() => {
    const map: Record<string, string> = {};
    for (const item of parsedPreviewItems) {
      const k = String((item as any)?.key || '').trim();
      const title = String((item as any)?.translations?.en?.title || '').trim();
      if (k && title) map[k] = title;
    }
    return map;
  }, [parsedPreviewItems]);

  const parsedRootsCount = useMemo(
    () => parsedPreviewItems.filter((item: any) => item?.mandatoryRoots === true).length,
    [parsedPreviewItems]
  );

  const resumableDraftEntries = useMemo(
    () => mergeResumableCountryDrafts(savedDrafts, countryScope?.allowedCountries),
    [savedDrafts, countryScope?.allowedCountries]
  );
  const displayCountryName = countryNameEn.trim() || 'New country';

  const renderInlineContinueError = () =>
    banner?.type === 'error' ? (
      <div
        role="alert"
        data-testid="wizard-continue-error"
        className="px-3.5 py-2 rounded-xl bg-[#FBECEC] border border-[#EAC2C2] text-[#7D1821] text-xs sm:text-sm flex items-start gap-2 max-w-lg"
      >
        <AlertTriangle size={15} className="shrink-0 mt-0.5" />
        <span className="break-words">{banner.text}</span>
      </div>
    ) : null;

  const flagEmoji = getCountryFlagEmoji(countryCode);
  const wizardCountryMedia = useMemo(
    () => resolveStudioCountryMedia(countryCode),
    [countryCode]
  );
  const heroImage = wizardCountryMedia.hero.src;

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

      {/* Resume Saved Drafts Strip (Authorized DB Drafts + Local Drafts on Step 1) */}
      {step === 1 && resumableDraftEntries.length > 0 && (
        <div
          data-testid="wizard-resume-drafts-strip"
          className="p-4 rounded-2xl bg-[#F5F3EC] border border-[#E2DDD0] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-sm text-[#2D3025]">
            <Clock size={16} className="text-[#5D6B3C] shrink-0" />
            <span>
              <strong>Resume a country draft:</strong> authorized database drafts and local working files.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {resumableDraftEntries.slice(0, 8).map((d) => (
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
                  {d.isTestCountry ? ' · Sandbox' : ''}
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
                key={`wizard-hero-mobile-${countryCode || 'custom'}`}
                src={heroImage}
                alt={`${displayCountryName} landscape preview`}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.dataset.fallbackApplied) {
                    img.dataset.fallbackApplied = '1';
                    img.src = STUDIO_NEUTRAL_MEDIA.hero;
                  }
                }}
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
              key={`wizard-hero-desktop-${countryCode || 'custom'}`}
              src={heroImage}
              alt={`${displayCountryName} landscape preview`}
              referrerPolicy="no-referrer"
              onError={(e) => {
                const img = e.currentTarget;
                if (!img.dataset.fallbackApplied) {
                  img.dataset.fallbackApplied = '1';
                  img.src = STUDIO_NEUTRAL_MEDIA.hero;
                }
              }}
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
                {isCustomCountry ? (
                  <input
                    id="wizard-currency"
                    data-testid="wizard-currency-input"
                    type="text"
                    maxLength={3}
                    list="wizard-currency-datalist"
                    value={currencyCode}
                    onChange={(e) =>
                      setCurrencyCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))
                    }
                    placeholder="3-letter ISO (e.g. TRY, EUR, JPY)"
                    className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#CFCAC0] focus:border-[#800020] text-sm font-medium text-[#1F2119] uppercase outline-none"
                  />
                ) : (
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
                )}
                <datalist id="wizard-currency-datalist">
                  {CURRENCY_OPTIONS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </datalist>
              </div>

              {/* Language */}
              <div className="space-y-1.5">
                <label
                  htmlFor="wizard-language"
                  className="block text-[11px] font-bold uppercase tracking-[0.09em] text-[#3F4136]"
                >
                  LANGUAGE
                </label>
                {isCustomCountry ? (
                  <input
                    id="wizard-language"
                    data-testid="wizard-language-input"
                    type="text"
                    maxLength={10}
                    list="wizard-language-datalist"
                    value={defaultLocale}
                    onChange={(e) => setDefaultLocale(e.target.value.toLowerCase().trim())}
                    placeholder="ISO code (e.g. en, tr, ja)"
                    className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#CFCAC0] focus:border-[#800020] text-sm font-medium text-[#1F2119] outline-none"
                  />
                ) : (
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
                )}
                <datalist id="wizard-language-datalist">
                  {LANGUAGE_OPTIONS.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </datalist>
              </div>

              {/* Time Zone */}
              <div className="space-y-1.5">
                <label
                  htmlFor="wizard-timezone"
                  className="block text-[11px] font-bold uppercase tracking-[0.09em] text-[#3F4136]"
                >
                  TIME ZONE
                </label>
                {isCustomCountry ? (
                  <input
                    id="wizard-timezone"
                    data-testid="wizard-timezone-input"
                    type="text"
                    list="wizard-timezone-datalist"
                    value={timeZone}
                    onChange={(e) => setTimeZone(e.target.value.trim())}
                    placeholder="IANA zone (e.g. Europe/Istanbul)"
                    className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#CFCAC0] focus:border-[#800020] text-sm font-medium text-[#1F2119] outline-none"
                  />
                ) : (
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
                )}
                <datalist id="wizard-timezone-datalist">
                  {TIMEZONE_OPTIONS.map((tz) => (
                    <option key={tz} value={tz} />
                  ))}
                </datalist>
              </div>

              {/* Calling Code */}
              <div className="space-y-1.5">
                <label
                  htmlFor="wizard-calling-code"
                  className="block text-[11px] font-bold uppercase tracking-[0.09em] text-[#3F4136]"
                >
                  CALLING CODE
                </label>
                {isCustomCountry ? (
                  <input
                    id="wizard-calling-code"
                    data-testid="wizard-calling-code-input"
                    type="text"
                    maxLength={5}
                    list="wizard-calling-code-datalist"
                    value={phonePrefix}
                    onChange={(e) => setPhonePrefix(e.target.value.trim())}
                    placeholder="e.g. +90 or +81"
                    className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#CFCAC0] focus:border-[#800020] text-sm font-medium text-[#1F2119] outline-none"
                  />
                ) : (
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
                )}
                <datalist id="wizard-calling-code-datalist">
                  {CALLING_CODE_OPTIONS.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </div>
            </div>

            {isCustomCountry && (
              <div
                data-testid="wizard-country-purpose-selector"
                className="pt-3 border-t border-[#ECE8DE] space-y-2.5"
              >
                <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-[#3F4136]">
                  COUNTRY DRAFT PURPOSE
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label
                    className={`p-3.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                      !isTestCountry && countryCode.trim().toUpperCase() !== 'ZZ'
                        ? 'bg-[#FAF9F5] border-[#800020] text-[#1F2119]'
                        : 'bg-white border-[#DFDBD0] text-[#5B5D51]'
                    } ${countryCode.trim().toUpperCase() === 'ZZ' ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="radio"
                        name="wizard-country-purpose"
                        data-testid="wizard-real-draft-radio"
                        disabled={countryCode.trim().toUpperCase() === 'ZZ'}
                        checked={!isTestCountry && countryCode.trim().toUpperCase() !== 'ZZ'}
                        onChange={() => setIsTestCountry(false)}
                        className="accent-[#800020] mt-0.5"
                      />
                      <div>
                        <p className="font-semibold text-[#1F2119]">Real private country draft</p>
                        <p className="text-[11px] text-[#5B5D51] mt-0.5">
                          Private to Studio until all launch gates pass and the Creator approves public release.
                        </p>
                      </div>
                    </div>
                  </label>

                  <label
                    className={`p-3.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                      isTestCountry || countryCode.trim().toUpperCase() === 'ZZ'
                        ? 'bg-[#FAF9F5] border-[#800020] text-[#1F2119]'
                        : 'bg-white border-[#DFDBD0] text-[#5B5D51]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="radio"
                        name="wizard-country-purpose"
                        data-testid="wizard-test-country-checkbox"
                        checked={isTestCountry || countryCode.trim().toUpperCase() === 'ZZ'}
                        onChange={() => setIsTestCountry(true)}
                        className="accent-[#800020] mt-0.5"
                      />
                      <div>
                        <p className="font-semibold text-[#1F2119]">Permanent test sandbox</p>
                        <p className="text-[11px] text-[#5B5D51] mt-0.5">
                          Permanently blocked from public launch and real notifications (required for ZZ Zedland).
                        </p>
                      </div>
                    </div>
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Step 1 Footer Buttons (matches Render 01) */}
          <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
            {!canSaveStep1Country && (
              <span
                data-testid="wizard-creator-new-country-notice"
                className="text-xs text-[#800020] font-medium mr-auto"
              >
                Only the verified Global Creator can register a new country. Select your assigned country to edit its draft setup.
              </span>
            )}
            {renderInlineContinueError()}
            <button
              type="button"
              data-testid="wizard-save-draft-btn"
              disabled={isBusy || !canSaveStep1Country || !backendCaps.countrySetupRpcReady}
              title={
                !canSaveStep1Country
                  ? 'Registering a new country requires the verified Global Creator'
                  : !backendCaps.countrySetupRpcReady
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
              disabled={isBusy || (!canSaveStep1Country && !isBackendPreviewOnly)}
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
      {/* STEP 2 — DESTINATIONS & SERVICE AREAS (Automated Package Upload)  */}
      {/* ================================================================= */}
      {step === 2 && (
        <div className="space-y-5">
          {/* Primary Action Card: Upload Country Package (One Upload for Steps 2 & 3) */}
          <div className="bg-white border border-[#DDD8CC] rounded-2xl p-6 space-y-5 shadow-[0_1px_2px_rgba(45,48,37,0.03)]">
            <div className="flex flex-col gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-[#800020] text-white flex items-center justify-center shrink-0 mt-0.5">
                  <Package size={20} />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="font-serif text-[24px] font-bold text-[#2D3025] tracking-tight leading-tight">
                    Destinations &amp; regions for {displayCountryName}
                  </h2>
                  <p className="text-sm text-[#5B5D51] mt-1 max-w-2xl leading-relaxed">
                    Download our standardized 5-sheet Excel template (.xlsx) or upload your completed Excel, JSON, or CSV package once to automatically derive every region without duplicates and carry all places straight into Step 3.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 sm:pl-[58px]">
                <button
                  type="button"
                  data-testid="wizard-step2-download-excel-btn"
                  onClick={() => handleDownloadUniversalExcel(false)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#D4CFC3] hover:border-[#2D3025] text-[#2D3025] text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FileSpreadsheet size={16} className="text-[#5D6B3C]" />
                  <span>Download Excel template (.xlsx)</span>
                </button>
                <input
                  ref={step2PackageInputRef}
                  type="file"
                  accept=".xlsx,.json,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/json,text/csv"
                  className="hidden"
                  data-testid="wizard-step2-package-input"
                  onChange={(e) => {
                    handleUploadCountryPackageInStep2(e.target.files?.[0]);
                    e.currentTarget.value = '';
                  }}
                />
                <button
                  type="button"
                  data-testid="wizard-step2-upload-package-btn"
                  onClick={() => step2PackageInputRef.current?.click()}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-xs whitespace-nowrap"
                >
                  <Upload size={16} />
                  <span>Upload country package</span>
                </button>
              </div>
            </div>

            {step2PackageError && (
              <div
                role="alert"
                data-testid="wizard-step2-package-error"
                className="p-4 rounded-xl bg-[#FBECEC] border border-[#EAC2C2] text-sm text-[#7D1821] flex items-start gap-2.5"
              >
                <AlertTriangle size={17} className="shrink-0 mt-0.5" />
                <span>{step2PackageError}</span>
              </div>
            )}

            {/* Loaded package active summary badge (when already applied from Step 2) */}
            {packageLoadedFromStep2 && draftFileName && !pendingPackagePreview && (
              <div
                data-testid="wizard-step2-package-loaded-summary"
                className="px-4 py-3 rounded-xl bg-[#EEF4E8] border border-[#C9DAB8] text-sm text-[#2D451F] flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 size={17} className="text-[#5D6B3C] shrink-0" />
                  <span>
                    Package loaded: <strong>{draftFileName}</strong> · {parsedPreviewItems.length} places · {parsedRootsCount} signature Roots · Ready for Step 3 without re-uploading.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => step2PackageInputRef.current?.click()}
                  className="text-xs font-semibold text-[#2D451F] underline underline-offset-4 hover:text-[#800020] cursor-pointer"
                >
                  Upload a different package
                </button>
              </div>
            )}

            {/* Visual Pre-Save Preview of Extracted Regions */}
            {pendingPackagePreview && (
              <div
                data-testid="wizard-step2-package-preview"
                className="rounded-2xl border border-[#C9DAB8] bg-[#FAF9F5] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#E4E0D6]">
                  <div>
                    <div className="flex items-center gap-2 text-[#2D451F]">
                      <CheckCircle2 size={18} className="text-[#5D6B3C]" />
                      <h3 className="font-serif text-lg font-bold">
                        Package preview — review extracted regions before saving
                      </h3>
                    </div>
                    <p className="text-xs text-[#4A4C40] mt-1">
                      File <strong>{pendingPackagePreview.fileName}</strong> verified for{' '}
                      <strong>
                        {displayCountryName} ({pendingPackagePreview.extraction.countryCode})
                      </strong>
                      . Edit any region name or local name below — exact original{' '}
                      <span className="font-mono">serviceAreaId</span> codes stay preserved.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <span className="px-2.5 py-1 rounded-md bg-white border border-[#DFDBD0] text-[#2D3025] tabular-nums">
                      {pendingPackagePreview.editableRegions.length} regions
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-white border border-[#DFDBD0] text-[#2D3025] tabular-nums">
                      {pendingPackagePreview.extraction.totalRecommendations} places
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-[#EFE6C8] text-[#6B4E14] tabular-nums">
                      {pendingPackagePreview.extraction.mandatoryRootsCount} Roots
                    </span>
                  </div>
                </div>

                {pendingPackagePreview.extraction.existingMatchedCount > 0 && (
                  <p className="text-xs text-[#3B5728] bg-[#EEF4E8] border border-[#C9DAB8] px-3.5 py-2 rounded-xl">
                    Matched {pendingPackagePreview.extraction.existingMatchedCount} existing{' '}
                    {pendingPackagePreview.extraction.existingMatchedCount === 1 ? 'region' : 'regions'} and detected{' '}
                    {pendingPackagePreview.extraction.newRegionsCount} new{' '}
                    {pendingPackagePreview.extraction.newRegionsCount === 1 ? 'region' : 'regions'}. Existing regions will not be duplicated.
                  </p>
                )}

                {pendingPackagePreview.extraction.hasAdditiveServiceAreas && (
                  <p className="text-xs text-[#4A4C40] bg-white border border-[#E4E0D6] px-3.5 py-2 rounded-xl">
                    Region display names and local names supplied in the package’s optional{' '}
                    <span className="font-mono">serviceAreas</span> list have been pre-filled below.
                  </p>
                )}

                {pendingPackagePreview.extraction.unmappedRecommendationKeys.length > 0 && (
                  <div className="text-xs text-[#7D1821] bg-[#FBECEC] border border-[#EAC2C2] px-3.5 py-2.5 rounded-xl flex items-start gap-2">
                    <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                    <span>
                      {pendingPackagePreview.extraction.unmappedRecommendationKeys.length} place(s) have no{' '}
                      <span className="font-mono">serviceAreaId</span> (
                      {pendingPackagePreview.extraction.unmappedRecommendationKeys.slice(0, 5).join(', ')}
                      {pendingPackagePreview.extraction.unmappedRecommendationKeys.length > 5 ? ', …' : ''}
                      ). Studio never invents regions: add your regions manually below (or include them in your Excel/JSON package), click <strong>Continue to recommendations</strong> to save them to the database first, then assign each place inline on Step 3 without editing JSON.
                    </span>
                  </div>
                )}

                <div className="max-h-[340px] overflow-y-auto divide-y divide-[#ECE8DE] rounded-xl border border-[#DFDBD0] bg-white">
                  {pendingPackagePreview.editableRegions.map((reg, idx) => (
                    <div
                      key={reg.code}
                      data-testid={`wizard-preview-region-row-${reg.code}`}
                      className="p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center"
                    >
                      <div className="sm:col-span-4 space-y-1">
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5B5D51]">
                          Region name
                        </label>
                        <input
                          type="text"
                          data-testid={`preview-region-name-${reg.code}`}
                          value={reg.name_en}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setPendingPackagePreview((prev) => {
                              if (!prev) return prev;
                              const nextRegions = [...prev.editableRegions];
                              nextRegions[idx] = { ...nextRegions[idx], name_en: nextVal };
                              return { ...prev, editableRegions: nextRegions };
                            });
                          }}
                          className="w-full h-9 px-3 rounded-lg bg-[#FAF9F5] border border-[#D7D3C7] focus:border-[#800020] text-sm font-medium text-[#2D3025] outline-none"
                        />
                      </div>

                      <div className="sm:col-span-3 space-y-1">
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5B5D51]">
                          Local name
                        </label>
                        <input
                          type="text"
                          data-testid={`preview-region-local-${reg.code}`}
                          value={reg.name_sr}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setPendingPackagePreview((prev) => {
                              if (!prev) return prev;
                              const nextRegions = [...prev.editableRegions];
                              nextRegions[idx] = { ...nextRegions[idx], name_sr: nextVal };
                              return { ...prev, editableRegions: nextRegions };
                            });
                          }}
                          className="w-full h-9 px-3 rounded-lg bg-[#FAF9F5] border border-[#D7D3C7] focus:border-[#800020] text-sm text-[#2D3025] outline-none"
                        />
                      </div>

                      <div className="sm:col-span-5 flex flex-wrap items-center justify-between sm:justify-end gap-2 pt-1 sm:pt-4">
                        <span
                          title="Original serviceAreaId preserved verbatim"
                          className="px-2 py-1 rounded-md bg-[#F5F3EC] border border-[#E4E0D6] font-mono text-[11px] text-[#3F4136] truncate max-w-[200px]"
                        >
                          {reg.code}
                        </span>
                        <span className="px-2 py-1 rounded-md bg-[#FAF9F5] border border-[#DFDBD0] text-[11px] font-semibold text-[#2D3025] tabular-nums">
                          {reg.recommendationCount}{' '}
                          {reg.recommendationCount === 1 ? 'place' : 'places'}
                        </span>
                        <span
                          className={`px-2 py-1 rounded-md text-[11px] font-semibold ${
                            reg.matchStatus === 'existing'
                              ? 'bg-[#EEF4E8] text-[#2D451F]'
                              : 'bg-[#F8ECEF] text-[#800020]'
                          }`}
                        >
                          {reg.matchStatus === 'existing' ? 'Existing' : 'New'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPendingPackagePreview(null);
                      setStep2PackageError(null);
                    }}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-[#D4CFC3] text-sm font-semibold text-[#2D3025] cursor-pointer"
                  >
                    Cancel preview
                  </button>
                  <button
                    type="button"
                    data-testid="wizard-step2-apply-package-btn"
                    onClick={() => {
                      applyPendingStep2PackageToDraft();
                    }}
                    className="min-h-[42px] px-5 py-2 rounded-xl bg-[#2D3025] hover:bg-[#3E4234] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Check size={16} />
                    <span>
                      Apply {pendingPackagePreview.editableRegions.length} regions &amp; keep package for Step 3
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Active Regions List (with recommendation counts, inline Edit, and linked-data protection) */}
            {serviceAreas.length === 0 && !pendingPackagePreview ? (
              <div className="p-6 rounded-xl bg-[#FAF9F5] border border-dashed border-[#D7D3C7] text-center text-sm text-[#6B6D61]">
                Upload a country package above to populate all regions automatically, or add a region manually below.
              </div>
            ) : serviceAreas.length > 0 ? (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-[0.09em] text-[#4A4C40]">
                    Configured regions ({serviceAreas.length})
                  </h3>
                  <span className="text-xs text-[#6B6D61]">
                    Region names can be edited anytime; original area references remain locked to protect linked recommendations.
                  </span>
                </div>
                <div
                  data-testid="wizard-areas-list"
                  className="divide-y divide-[#ECE8DE] rounded-xl border border-[#E4E0D6] overflow-hidden"
                >
                  {serviceAreas.map((area) => {
                    const lowerCode = area.code.toLowerCase();
                    const linkedInfo = recCountsByServiceArea[lowerCode];
                    const linkedCount = linkedInfo?.count || 0;
                    const isPersisted = persistedAreaCodes.includes(lowerCode);
                    const isProtectedFromRemoval = linkedCount > 0 || isPersisted;
                    const isEditing = editingAreaCode === area.code;

                    return (
                      <div
                        key={area.code}
                        data-testid={`wizard-area-row-${area.code}`}
                        className="px-4 py-3.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        {isEditing ? (
                          <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                            <div className="sm:col-span-5 space-y-1">
                              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5B5D51]">
                                Region name
                              </label>
                              <input
                                type="text"
                                data-testid={`wizard-area-edit-name-${area.code}`}
                                value={editingAreaNameEn}
                                onChange={(e) => setEditingAreaNameEn(e.target.value)}
                                className="w-full h-9 px-3 rounded-lg bg-[#FAF9F5] border border-[#800020] text-sm text-[#2D3025] outline-none"
                              />
                            </div>
                            <div className="sm:col-span-4 space-y-1">
                              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5B5D51]">
                                Local name
                              </label>
                              <input
                                type="text"
                                data-testid={`wizard-area-edit-local-${area.code}`}
                                value={editingAreaNameLocal}
                                onChange={(e) => setEditingAreaNameLocal(e.target.value)}
                                className="w-full h-9 px-3 rounded-lg bg-[#FAF9F5] border border-[#D7D3C7] text-sm text-[#2D3025] outline-none"
                              />
                            </div>
                            <div className="sm:col-span-3 flex items-center gap-1.5">
                              <button
                                type="button"
                                data-testid={`wizard-area-edit-save-${area.code}`}
                                onClick={handleSaveEditArea}
                                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#2D3025] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Check size={14} />
                                <span>Save</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingAreaCode(null)}
                                className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#FAF9F5] border border-[#D7D3C7] text-[#4A4C40] text-xs font-semibold cursor-pointer"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-3 min-w-0">
                              <MapPin size={16} className="text-[#800020] shrink-0" />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="font-serif text-base font-bold text-[#2D3025] truncate">
                                    {area.name_en}
                                  </p>
                                  {linkedCount > 0 && (
                                    <span
                                      data-testid={`wizard-area-rec-count-${area.code}`}
                                      className="px-2 py-0.5 rounded-md bg-[#EEF4E8] text-[#2D451F] text-[11px] font-semibold tabular-nums"
                                    >
                                      {linkedCount} {linkedCount === 1 ? 'place' : 'places'}
                                    </span>
                                  )}
                                  {isPersisted && (
                                    <span className="px-2 py-0.5 rounded-md bg-[#F5F3EC] text-[#5B5D51] text-[11px] font-medium">
                                      Saved
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-[#6B6D61] truncate">
                                  {area.name_sr !== area.name_en ? `${area.name_sr} · ` : ''}
                                  Area reference: <span className="font-mono">{area.code}</span>
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                data-testid={`wizard-area-edit-${area.code}`}
                                onClick={() => handleStartEditArea(area)}
                                aria-label={`Edit ${area.name_en}`}
                                title="Edit region name"
                                className="min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#4A4C40] hover:text-[#2D3025] hover:bg-[#F5F3EC] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Pencil size={13} />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                data-testid={`wizard-area-remove-${area.code}`}
                                disabled={isProtectedFromRemoval}
                                title={
                                  linkedCount > 0
                                    ? `Protected: linked to ${linkedCount} place(s) in the loaded package`
                                    : isPersisted
                                      ? 'Protected: already saved in database to prevent breaking linked places'
                                      : `Remove ${area.name_en}`
                                }
                                onClick={() => {
                                  if (isProtectedFromRemoval) return;
                                  setServiceAreas((prev) =>
                                    prev.filter((a) => a.code !== area.code)
                                  );
                                }}
                                aria-label={`Remove ${area.name_en}`}
                                className="p-2 rounded-lg text-[#7B7D6F] hover:text-[#800020] hover:bg-[#FBECEC] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-[#7B7D6F]"
                              >
                                {isProtectedFromRemoval ? <Lock size={14} /> : <Trash2 size={15} />}
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* Secondary Manual Region Addition */}
            <div className="pt-4 border-t border-[#ECE8DE] space-y-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-[0.09em] text-[#4A4C40]">
                  Or add a region manually (optional)
                </h3>
                <p className="text-xs text-[#6B6D61] mt-0.5">
                  Use this for extra areas not yet in your package, or when building a country from scratch.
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
                    placeholder="e.g. Ciudad Antigua"
                    className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#D7D3C7] focus:border-[#800020] text-sm text-[#2D3025] outline-none"
                  />
                </div>

                <div className="sm:col-span-3">
                  <button
                    type="button"
                    data-testid="wizard-add-area-btn"
                    disabled={!newAreaNameEn.trim()}
                    onClick={handleAddArea}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#2D3025] hover:bg-[#2D3025] hover:text-white text-[#2D3025] text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45"
                  >
                    <Plus size={16} />
                    <span>Add region</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#D4CFC3] text-sm font-semibold text-[#2D3025] cursor-pointer"
            >
              Back
            </button>
            <div className="flex flex-wrap items-center justify-end gap-3">
              {renderInlineContinueError()}
              <button
                type="button"
                disabled={isBusy || !backendCaps.countrySetupRpcReady}
                title={
                  !backendCaps.countrySetupRpcReady
                    ? 'Disabled until Package 2A.3 database functions are deployed'
                    : undefined
                }
                onClick={async () => {
                  const appliedAreas = pendingPackagePreview
                    ? applyPendingStep2PackageToDraft()
                    : serviceAreas;
                  if (pendingPackagePreview && !appliedAreas) return;
                  await persistCurrentDraftToServerAndLocal(2, appliedAreas || serviceAreas);
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white border border-[#D4CFC3] hover:border-[#2D3025] text-sm font-semibold text-[#2D3025] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Save draft
              </button>
              <button
                type="button"
                data-testid="wizard-continue-recommendations-btn"
                disabled={
                  isBusy ||
                  (backendCaps.countrySetupRpcReady &&
                    serviceAreas.length === 0 &&
                    !pendingPackagePreview)
                }
                onClick={async () => {
                  let effectiveAreas = serviceAreas;
                  if (pendingPackagePreview) {
                    const merged = applyPendingStep2PackageToDraft();
                    if (!merged) return;
                    effectiveAreas = merged;
                  }
                  if (!backendCaps.countrySetupRpcReady) {
                    setStep(3);
                    return;
                  }
                  const ok = await persistCurrentDraftToServerAndLocal(3, effectiveAreas);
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
                  data-testid="wizard-download-excel-template-btn"
                  onClick={() => handleDownloadUniversalExcel(false)}
                  className="text-sm font-semibold text-[#2D3025] underline underline-offset-4 hover:text-[#800020] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <FileSpreadsheet size={15} className="text-[#5D6B3C]" />
                  <span>Download Excel template (.xlsx)</span>
                </button>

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
                  className="text-xs font-medium text-[#5B5D51] hover:text-[#2D3025] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Download size={13} />
                  <span>CSV template</span>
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
                  className="text-xs font-medium text-[#5B5D51] hover:text-[#2D3025] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Download size={13} />
                  <span>JSON template</span>
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.json,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/json,text/csv"
                  className="hidden"
                  data-testid="wizard-draft-file-input"
                  onChange={(e) => {
                    handleUploadRecommendationFile(e.target.files?.[0]);
                    e.currentTarget.value = '';
                  }}
                />
                <button
                  type="button"
                  data-testid="wizard-upload-file-btn"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-[#800020] text-[#800020] hover:bg-[#800020] hover:text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Upload file (.xlsx / JSON / CSV)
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
                data-testid={
                  packageLoadedFromStep2
                    ? 'wizard-step3-reused-package-banner'
                    : 'wizard-loaded-file-pill'
                }
                className={`px-4 py-3 rounded-xl border text-sm flex flex-wrap items-center justify-between gap-3 ${
                  packageLoadedFromStep2
                    ? 'bg-[#EEF4E8] border-[#C9DAB8] text-[#2D451F]'
                    : 'bg-[#FAF9F5] border-[#E4E0D6] text-[#2D3025]'
                }`}
              >
                <div className="flex items-center gap-2">
                  {packageLoadedFromStep2 && (
                    <CheckCircle2 size={16} className="text-[#5D6B3C] shrink-0" />
                  )}
                  <span>
                    {packageLoadedFromStep2 ? 'Loaded automatically from Step 2: ' : 'Ready to check: '}
                    <strong>{draftFileName}</strong> ({parsedPreviewItems.length} places ·{' '}
                    {parsedRootsCount} signature Roots)
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs font-semibold text-[#2D3025] underline underline-offset-4 hover:text-[#800020] cursor-pointer"
                  >
                    Replace file
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftFileName('');
                      setDraftJsonText('');
                      setPackageLoadedFromStep2(false);
                      setPreviewSummary(null);
                      setPreviewBlocking([]);
                      setPreviewValid(false);
                      setInlineFixTargetKey(null);
                      setInlineFixDraft(null);
                      lastAutoValidatedSigRef.current = '';
                    }}
                    className="text-xs font-semibold text-[#800020] hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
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

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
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

                {draftJsonText.trim() && (
                  <button
                    type="button"
                    data-testid="wizard-download-working-excel-btn"
                    onClick={() => handleDownloadUniversalExcel(true)}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#D4CFC3] hover:border-[#2D3025] text-[#2D3025] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download size={14} className="text-[#5D6B3C]" />
                    <span>Save working copy (.xlsx)</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                data-testid="wizard-manual-rec-toggle-btn"
                onClick={() => {
                  const opening = !showManualPlaceForm;
                  setShowManualPlaceForm(opening);
                  if (opening && !manualServiceAreaId && serviceAreas[0]) {
                    setManualServiceAreaId(serviceAreas[0].code);
                  }
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FAF9F5] border border-[#D4CFC3] hover:border-[#800020] text-xs font-semibold text-[#2D3025] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={14} className="text-[#800020]" />
                <span>{showManualPlaceForm ? 'Hide manual place editor' : 'Add or edit a place manually'}</span>
              </button>
            </div>

            {/* Separate Manual Place Entry & Editing Panel (Subsequent Additions & Corrections) */}
            {showManualPlaceForm && (
              <div
                data-testid="wizard-manual-rec-panel"
                className="p-5 rounded-2xl bg-[#FAF9F5] border border-[#DFDBD0] space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E4E0D6]">
                  <div>
                    <h3 className="font-serif text-lg font-bold text-[#2D3025]">
                      Manual place entry &amp; editing
                    </h3>
                    <p className="text-xs text-[#5B5D51]">
                      Add a single place or refine an existing draft without opening Excel or JSON. Missing facts are never invented automatically.
                    </p>
                  </div>
                  <select
                    data-testid="wizard-manual-rec-select"
                    value={manualSelectedKey}
                    onChange={(e) => handleSelectManualPlaceKey(e.target.value)}
                    className="h-9 px-3 rounded-lg bg-white border border-[#D7D3C7] text-xs font-semibold text-[#2D3025] outline-none cursor-pointer"
                  >
                    <option value="__NEW__">+ Add a new place</option>
                    {parsedPreviewItems.map((item: any, idx: number) => {
                      const k = String(item?.key || `${countryCode}-${String(idx + 1).padStart(2, '0')}`);
                      const t = String(item?.translations?.en?.title || 'Untitled');
                      return (
                        <option key={k} value={k}>
                          Edit {k} · {t.slice(0, 34)}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {manualPlaceError && (
                  <p className="text-xs font-semibold text-[#7D1821] bg-[#FBECEC] border border-[#EAC2C2] px-3 py-2 rounded-lg">
                    {manualPlaceError}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[#4A4C40]">
                      Place name (English) *
                    </label>
                    <input
                      type="text"
                      data-testid="manual-rec-title"
                      value={manualTitle}
                      onChange={(e) => setManualTitle(e.target.value)}
                      placeholder="Enter verified English place name"
                      className="w-full h-10 px-3 rounded-lg bg-white border border-[#D7D3C7] text-sm text-[#2D3025] outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[#4A4C40]">
                      Destination region *
                    </label>
                    <select
                      data-testid="manual-rec-service-area"
                      value={manualServiceAreaId}
                      onChange={(e) => setManualServiceAreaId(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg bg-white border border-[#D7D3C7] text-sm text-[#2D3025] outline-none"
                    >
                      <option value="">Choose a region...</option>
                      {serviceAreas.map((a) => (
                        <option key={a.code} value={a.code}>
                          {a.name_en}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[#4A4C40]">
                      Category *
                    </label>
                    <select
                      data-testid="manual-rec-category"
                      value={manualCategory}
                      onChange={(e) => setManualCategory(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg bg-white border border-[#D7D3C7] text-sm text-[#2D3025] outline-none"
                    >
                      {EXCEL_CATEGORY_OPTIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-end pb-1">
                    <label className="inline-flex items-center gap-2 text-sm text-[#2D3025] cursor-pointer">
                      <input
                        type="checkbox"
                        data-testid="manual-rec-roots"
                        checked={manualMandatoryRoots}
                        onChange={(e) => setManualMandatoryRoots(e.target.checked)}
                        className="w-4 h-4 accent-[#800020]"
                      />
                      <span>Mandatory Signature ROOTS place</span>
                    </label>
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label className="block text-[11px] font-semibold text-[#4A4C40]">
                      Short summary (1–2 sentences) *
                    </label>
                    <textarea
                      rows={2}
                      data-testid="manual-rec-short-desc"
                      value={manualShortDesc}
                      onChange={(e) => setManualShortDesc(e.target.value)}
                      placeholder="Calm, factual summary for visitors"
                      className="w-full p-2.5 rounded-lg bg-white border border-[#D7D3C7] text-sm text-[#2D3025] outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[#4A4C40]">
                      Map latitude *
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      data-testid="manual-rec-lat"
                      value={manualLat}
                      onChange={(e) => setManualLat(e.target.value)}
                      placeholder="e.g. 40.4168"
                      className="w-full h-10 px-3 rounded-lg bg-white border border-[#D7D3C7] font-mono text-sm text-[#2D3025] outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[#4A4C40]">
                      Map longitude *
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      data-testid="manual-rec-lng"
                      value={manualLng}
                      onChange={(e) => setManualLng(e.target.value)}
                      placeholder="e.g. -3.7038"
                      className="w-full h-10 px-3 rounded-lg bg-white border border-[#D7D3C7] font-mono text-sm text-[#2D3025] outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[#4A4C40]">
                      Opening hours (optional)
                    </label>
                    <input
                      type="text"
                      data-testid="manual-rec-hours"
                      value={manualOpeningHours}
                      onChange={(e) => setManualOpeningHours(e.target.value)}
                      placeholder="e.g. Daily 09:00–18:00"
                      className="w-full h-10 px-3 rounded-lg bg-white border border-[#D7D3C7] text-sm text-[#2D3025] outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[#4A4C40]">
                      Best transport (optional)
                    </label>
                    <select
                      data-testid="manual-rec-transport"
                      value={manualTransport}
                      onChange={(e) => setManualTransport(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg bg-white border border-[#D7D3C7] text-sm text-[#2D3025] outline-none"
                    >
                      {EXCEL_TRANSPORT_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[#4A4C40]">
                      Suggested photo link (optional — human approval still required)
                    </label>
                    <input
                      type="text"
                      data-testid="manual-rec-photo-url"
                      value={manualPhotoUrl}
                      onChange={(e) => setManualPhotoUrl(e.target.value)}
                      placeholder="https://... or /assets/..."
                      className="w-full h-10 px-3 rounded-lg bg-white border border-[#D7D3C7] text-sm text-[#2D3025] outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[#4A4C40]">
                      Photo source type (optional)
                    </label>
                    <select
                      data-testid="manual-rec-photo-source"
                      value={manualPhotoSource}
                      onChange={(e) => setManualPhotoSource(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg bg-white border border-[#D7D3C7] text-sm text-[#2D3025] outline-none"
                    >
                      <option value="">None selected</option>
                      {EXCEL_PHOTO_SOURCE_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowManualPlaceForm(false)}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-white border border-[#D4CFC3] text-xs font-semibold text-[#2D3025] cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    data-testid="wizard-manual-rec-save-btn"
                    onClick={() => void handleSaveManualPlaceToDraft()}
                    className="min-h-[40px] px-5 py-2 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check size={14} />
                    <span>Save place to draft &amp; validate</span>
                  </button>
                </div>
              </div>
            )}

            {/* Grouped Plain-English Preflight Summary & Ready-Only Partial Staging (Zero Fabrication) */}
            {packagePreflight && packagePreflight.parseable && packagePreflight.totalCount > 0 && (
              <div
                data-testid="wizard-preflight-summary"
                className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#DFDBD0] space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-base font-bold text-[#1F2119]">
                      Package preflight summary
                    </h3>
                    <p className="text-xs text-[#5B5D51]">
                      Your full working file stays untouched. Missing GPS pins, regions, or English text are never fabricated.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold tabular-nums">
                    <span
                      data-testid="preflight-ready-count"
                      className="px-2.5 py-1 rounded-md bg-[#EEF4E8] text-[#2D451F]"
                    >
                      {packagePreflight.readyKeys.length} ready now
                    </span>
                    <span
                      data-testid="preflight-held-count"
                      className={`px-2.5 py-1 rounded-md ${
                        packagePreflight.heldItems.length > 0
                          ? 'bg-[#FDF4E3] text-[#7A5110]'
                          : 'bg-white border border-[#DFDBD0] text-[#4A4C40]'
                      }`}
                    >
                      {packagePreflight.heldItems.length} need attention
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-white border border-[#DFDBD0] text-[#2D3025]">
                      {packagePreflight.totalMandatoryRoots} / 5 Roots
                    </span>
                  </div>
                </div>

                {packagePreflight.packageFatalErrors.length > 0 && (
                  <div
                    data-testid="preflight-fatal-integrity-notice"
                    className="p-3 rounded-xl bg-[#FBECEC] border border-[#EAC2C2] text-xs text-[#7D1821] space-y-1"
                  >
                    <p className="font-semibold">
                      Package-wide integrity issue(s) must be fixed before importing any subset:
                    </p>
                    {packagePreflight.packageFatalErrors.map((f) => (
                      <p key={f.code}>
                        • {f.message}
                        {f.keys.length > 0 ? ` (${f.keys.slice(0, 6).join(', ')})` : ''}
                      </p>
                    ))}
                  </div>
                )}

                {packagePreflight.groupedReasons.length > 0 && (
                  <div
                    data-testid="preflight-grouped-reasons"
                    className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs"
                  >
                    {packagePreflight.groupedReasons.map((grp) => (
                      <div
                        key={grp.id}
                        className="p-2.5 rounded-xl bg-white border border-[#E6E2D7] space-y-0.5"
                      >
                        <p className="font-semibold text-[#2D3025]">
                          {grp.label}: <span className="text-[#800020] tabular-nums">{grp.count}</span>
                        </p>
                        <p className="font-mono text-[11px] text-[#5B5D51] break-words">
                          {grp.keys.slice(0, 8).join(', ')}
                          {grp.keys.length > 8 ? ` (+${grp.keys.length - 8} more)` : ''}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {packagePreflight.canStageReadySubset && !stagedReadyPayload && (
                  <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-[#4A4C40]">
                      You can safely stage the <strong>{packagePreflight.readyKeys.length}</strong> verified place(s) now via{' '}
                      <span className="font-mono">patch_draft</span> while keeping the{' '}
                      <strong>{packagePreflight.heldItems.length}</strong> incomplete place(s) held in your working file.
                    </p>
                    <button
                      type="button"
                      data-testid="wizard-stage-ready-only-btn"
                      disabled={isBusy}
                      onClick={() => void handlePreviewReadyOnlySubset()}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#2D3025] hover:bg-[#3E4234] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Check size={14} />
                      <span>
                        Preview {packagePreflight.readyKeys.length} ready places only (skip{' '}
                        {packagePreflight.heldItems.length})
                      </span>
                    </button>
                  </div>
                )}

                {stagedReadyPayload && (
                  <div
                    data-testid="wizard-staged-ready-banner"
                    className="px-3.5 py-2.5 rounded-xl bg-[#EEF4E8] border border-[#C9DAB8] text-xs text-[#2D451F] flex flex-wrap items-center justify-between gap-2"
                  >
                    <span>
                      <strong>Ready-only draft mode active:</strong> importing{' '}
                      <strong>{stagedReadyPayload.stagedKeys.length}</strong> ready place(s);{' '}
                      <strong>{stagedReadyPayload.skippedKeys.length}</strong> held place(s) skipped safely (full working file preserved).
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setStagedReadyPayload(null);
                        setPreviewValid(false);
                        setConfirmSuperAdminImport(false);
                        void handleValidateAndPreviewImport(draftJsonText);
                      }}
                      className="font-semibold underline underline-offset-4 hover:text-[#800020] cursor-pointer"
                    >
                      Return to full package check
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Plain-English Per-Recommendation Corrective Error Cards with Inline Editor */}
            {previewBlocking.length > 0 && (
              <div
                data-testid="wizard-validation-errors"
                className="p-4 rounded-2xl bg-[#FBECEC] border border-[#EAC2C2] space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[#7D1821] font-semibold text-sm">
                    <AlertTriangle size={17} />
                    <span>
                      Please fix {previewBlocking.length}{' '}
                      {previewBlocking.length === 1 ? 'item' : 'items'} before importing
                    </span>
                  </div>
                  {previewBlocking.length > 8 && (
                    <button
                      type="button"
                      onClick={() => setShowAllBlockingErrors((v) => !v)}
                      className="text-xs font-semibold text-[#7D1821] underline underline-offset-4 cursor-pointer"
                    >
                      {showAllBlockingErrors
                        ? 'Show fewer'
                        : `Show all ${previewBlocking.length} items`}
                    </button>
                  )}
                </div>

                {inlineFixError && (
                  <p className="text-xs font-semibold text-[#7D1821] bg-white border border-[#EAC2C2] px-3 py-2 rounded-lg">
                    {inlineFixError}
                  </p>
                )}

                <ul className="space-y-2.5">
                  {(() => {
                    const visibleBlocking = showAllBlockingErrors
                      ? previewBlocking
                      : previewBlocking.slice(0, 8);
                    return visibleBlocking.map((err, i) => {
                      const isFirstForKey =
                        Boolean(err.itemKey) &&
                        visibleBlocking.findIndex((x) => x.itemKey === err.itemKey) === i;
                      const canEditInline =
                        isFirstForKey &&
                        Boolean(inspectDraftRecommendationByKey(draftJsonText, err.itemKey!));
                      const isInlineOpen =
                        isFirstForKey && inlineFixTargetKey === err.itemKey;
                      const recTitle = err.itemKey ? recTitleByKey[err.itemKey] : undefined;

                      return (
                        <li
                          key={`${err.rawCode}-${err.itemKey || 'global'}-${i}`}
                          data-testid={`wizard-blocker-item-${err.itemKey || i}`}
                          className="p-3.5 rounded-xl bg-white border border-[#F0D3D3] text-sm space-y-2.5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B5D51]">
                                {err.itemKey && (
                                  <span className="font-mono font-semibold text-[#7D1821]">
                                    {err.itemKey}
                                  </span>
                                )}
                                {err.worksheet && (
                                  <>
                                    {err.itemKey && <span aria-hidden="true">·</span>}
                                    <span
                                      data-testid={`wizard-blocker-sheet-loc-${err.itemKey || i}`}
                                      className="font-medium text-[#2D3025]"
                                    >
                                      Worksheet: {err.worksheet}
                                      {err.row ? ` · Row ${err.row}` : ''}
                                      {err.field ? ` · ${err.field}` : ''}
                                    </span>
                                  </>
                                )}
                                {recTitle && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-semibold text-[#2D3025] truncate">
                                      {recTitle}
                                    </span>
                                  </>
                                )}
                              </div>
                              <p className="font-semibold text-[#7D1821]">{err.headline}</p>
                              <p className="text-xs text-[#5B5D51]">
                                <strong>How to fix:</strong> {err.fixInstruction}
                              </p>
                            </div>

                            {canEditInline && (
                              <button
                                type="button"
                                data-testid={`wizard-inline-fix-btn-${err.itemKey}`}
                                onClick={() =>
                                  isInlineOpen
                                    ? (setInlineFixTargetKey(null), setInlineFixDraft(null))
                                    : handleOpenInlineFix(err.itemKey!)
                                }
                                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#FAF9F5] border border-[#D4CFC3] hover:border-[#800020] text-xs font-semibold text-[#2D3025] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                              >
                                <Pencil size={13} className="text-[#800020]" />
                                <span>{isInlineOpen ? 'Close editor' : 'Edit & fix inline'}</span>
                              </button>
                            )}
                          </div>

                          {/* Inline Recommendation Correction Panel (Zero Factual Fabrication) */}
                          {isInlineOpen && inlineFixDraft && (
                            <div
                              data-testid={`wizard-inline-fix-form-${err.itemKey}`}
                              className="p-3.5 rounded-xl bg-[#FAF9F5] border border-[#DFDBD0] space-y-3"
                            >
                              <p className="text-[11px] text-[#4A4C40]">
                                Enter verified values for this place directly. Missing coordinates, descriptions, or photos are never fabricated automatically.
                              </p>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5B5D51]">
                                    Place ID (key)
                                  </label>
                                  <input
                                    type="text"
                                    data-testid="inline-fix-key"
                                    value={inlineFixDraft.key}
                                    onChange={(e) =>
                                      setInlineFixDraft((prev) =>
                                        prev ? { ...prev, key: e.target.value } : prev
                                      )
                                    }
                                    className="w-full h-9 px-3 rounded-lg bg-white border border-[#D7D3C7] font-mono text-xs text-[#2D3025] outline-none"
                                  />
                                </div>

                                <div className="space-y-1">
                                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5B5D51]">
                                    Destination region (serviceAreaId)
                                  </label>
                                  <select
                                    data-testid="inline-fix-service-area"
                                    value={inlineFixDraft.serviceAreaId}
                                    onChange={(e) =>
                                      setInlineFixDraft((prev) =>
                                        prev ? { ...prev, serviceAreaId: e.target.value } : prev
                                      )
                                    }
                                    className="w-full h-9 px-3 rounded-lg bg-white border border-[#D7D3C7] text-xs text-[#2D3025] outline-none"
                                  >
                                    <option value="">Select a region...</option>
                                    {serviceAreas.map((a) => (
                                      <option key={a.code} value={a.code}>
                                        {a.name_en} ({a.code})
                                      </option>
                                    ))}
                                    {inlineFixDraft.serviceAreaId &&
                                      !serviceAreas.some(
                                        (a) => a.code === inlineFixDraft.serviceAreaId
                                      ) && (
                                        <option value={inlineFixDraft.serviceAreaId}>
                                          {inlineFixDraft.serviceAreaId} (unmatched)
                                        </option>
                                      )}
                                  </select>
                                </div>

                                <div className="space-y-1">
                                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5B5D51]">
                                    English title
                                  </label>
                                  <input
                                    type="text"
                                    data-testid="inline-fix-title"
                                    value={inlineFixDraft.title}
                                    onChange={(e) =>
                                      setInlineFixDraft((prev) =>
                                        prev ? { ...prev, title: e.target.value } : prev
                                      )
                                    }
                                    placeholder="Enter verified English title"
                                    className="w-full h-9 px-3 rounded-lg bg-white border border-[#D7D3C7] text-xs text-[#2D3025] outline-none"
                                  />
                                </div>

                                <div className="space-y-1">
                                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5B5D51]">
                                    Category
                                  </label>
                                  <input
                                    type="text"
                                    data-testid="inline-fix-category"
                                    value={inlineFixDraft.category}
                                    onChange={(e) =>
                                      setInlineFixDraft((prev) =>
                                        prev ? { ...prev, category: e.target.value } : prev
                                      )
                                    }
                                    placeholder="e.g. History, Nature, Gastronomy, Culture"
                                    className="w-full h-9 px-3 rounded-lg bg-white border border-[#D7D3C7] text-xs text-[#2D3025] outline-none"
                                  />
                                </div>

                                <div className="sm:col-span-2 space-y-1">
                                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5B5D51]">
                                    Short description (English)
                                  </label>
                                  <textarea
                                    rows={2}
                                    data-testid="inline-fix-short-desc"
                                    value={inlineFixDraft.shortDescription}
                                    onChange={(e) =>
                                      setInlineFixDraft((prev) =>
                                        prev ? { ...prev, shortDescription: e.target.value } : prev
                                      )
                                    }
                                    placeholder="Enter verified 1–2 sentence summary"
                                    className="w-full p-2.5 rounded-lg bg-white border border-[#D7D3C7] text-xs text-[#2D3025] outline-none"
                                  />
                                </div>

                                <div className="space-y-1">
                                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5B5D51]">
                                    Latitude (numeric)
                                  </label>
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    data-testid="inline-fix-lat"
                                    value={inlineFixDraft.lat}
                                    onChange={(e) =>
                                      setInlineFixDraft((prev) =>
                                        prev ? { ...prev, lat: e.target.value } : prev
                                      )
                                    }
                                    placeholder="Leave blank if unverified"
                                    className="w-full h-9 px-3 rounded-lg bg-white border border-[#D7D3C7] font-mono text-xs text-[#2D3025] outline-none"
                                  />
                                </div>

                                <div className="space-y-1">
                                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5B5D51]">
                                    Longitude (numeric)
                                  </label>
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    data-testid="inline-fix-lng"
                                    value={inlineFixDraft.lng}
                                    onChange={(e) =>
                                      setInlineFixDraft((prev) =>
                                        prev ? { ...prev, lng: e.target.value } : prev
                                      )
                                    }
                                    placeholder="Leave blank if unverified"
                                    className="w-full h-9 px-3 rounded-lg bg-white border border-[#D7D3C7] font-mono text-xs text-[#2D3025] outline-none"
                                  />
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#2D3025] cursor-pointer">
                                  <input
                                    type="checkbox"
                                    data-testid="inline-fix-roots-checkbox"
                                    checked={inlineFixDraft.mandatoryRoots}
                                    onChange={(e) =>
                                      setInlineFixDraft((prev) =>
                                        prev
                                          ? { ...prev, mandatoryRoots: e.target.checked }
                                          : prev
                                      )
                                    }
                                    className="accent-[#800020] w-4 h-4"
                                  />
                                  <span>Signature mandatory Roots place</span>
                                </label>

                                <div className="flex flex-wrap items-center gap-2">
                                  {inlineFixDraft.hasForbiddenFields && (
                                    <button
                                      type="button"
                                      data-testid="inline-fix-strip-forbidden-btn"
                                      onClick={() =>
                                        void handleSaveInlineFixAndRevalidate({
                                          stripForbiddenFields: true,
                                        })
                                      }
                                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#FBECEC] border border-[#EAC2C2] text-[#7D1821] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <ShieldAlert size={13} />
                                      <span>Remove protected photo/publish fields</span>
                                    </button>
                                  )}
                                  {inlineFixDraft.hasInvalidMediaCandidates && (
                                    <button
                                      type="button"
                                      data-testid="inline-fix-strip-media-btn"
                                      onClick={() =>
                                        void handleSaveInlineFixAndRevalidate({
                                          removeInvalidMediaCandidates: true,
                                        })
                                      }
                                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#FAF3DF] border border-[#E7D39B] text-[#6B4B10] text-xs font-semibold cursor-pointer"
                                    >
                                      Remove unsafe media link
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    data-testid={`wizard-inline-fix-save-${err.itemKey}`}
                                    onClick={() => void handleSaveInlineFixAndRevalidate()}
                                    className="min-h-[36px] px-4 py-1.5 rounded-lg bg-[#800020] hover:bg-[#6A001A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <Check size={14} />
                                    <span>Save fix &amp; re-validate</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}
                        </li>
                      );
                    });
                  })()}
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
                      !effectiveCanManageDrafts ||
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
            <div className="flex flex-wrap items-center justify-end gap-3">
              {renderInlineContinueError()}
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
          <div className="px-4 py-3 rounded-2xl bg-[#FAF9F5] border border-[#E4E0D6] text-xs sm:text-sm text-[#4A4C40]">
            Team provisioning stays separate from editorial packages. You can invite local collaborators now or continue straight to Visitor preview and add your team later without blocking private draft preparation.
          </div>

          <StudioTeamAccessSection
            countryCode={countryCode}
            countryName={displayCountryName}
            isSuperAdmin={isSuperAdmin}
            isCreator={isCreator}
            isCountrySuperAdmin={Boolean(wizardCountryEntry?.isCountrySuperAdmin)}
            canManageCountryTeam={effectiveCanManageTeam}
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
            <div className="flex flex-wrap items-center justify-end gap-3">
              {renderInlineContinueError()}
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
              <p
                data-testid="wizard-step5-loading"
                className="text-sm text-[#4A4C40] py-6"
              >
                Loading private draft places for {displayCountryName}...
              </p>
            ) : draftPreviewError ? (
              <div
                data-testid="wizard-step5-error-state"
                className="p-5 rounded-xl bg-[#FDF4E3] border border-[#E7D3A3] text-sm text-[#6B4E12] flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="font-semibold">
                    {draftPreviewIsOffline
                      ? `Private draft preview for ${displayCountryName} requires an active database connection.`
                      : `Could not load private drafts for ${displayCountryName}.`}
                  </p>
                  <p className="text-xs text-[#5B471C]">
                    Studio never substitutes another country&apos;s live places into this preview. ({draftPreviewError})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleLoadVisitorDraftPreview(countryCode)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-white border border-[#D4CFC3] hover:border-[#2D3025] text-xs font-semibold text-[#2D3025] cursor-pointer"
                >
                  Retry preview
                </button>
              </div>
            ) : draftPreviewRecs.length === 0 ? (
              <div
                data-testid="wizard-step5-empty-state"
                className="p-6 rounded-xl bg-[#FAF9F5] border border-[#E4E0D6] text-sm text-[#4A4C40] space-y-3"
              >
                <p>
                  No draft places saved for <strong>{displayCountryName}</strong> yet. Return to Step 3 to import verified drafts, or continue to Readiness review.
                </p>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-white border border-[#D4CFC3] hover:border-[#800020] text-xs font-semibold text-[#2D3025] cursor-pointer"
                >
                  Go to Step 3 · Import recommendations
                </button>
              </div>
            ) : (
              <div
                data-testid="wizard-draft-preview-grid"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
              >
                {draftPreviewRecs.slice(0, 6).map((rec) => {
                  const media = getStudioCardPreviewMedia(rec as any, countryCode);
                  const resolvedPreviewSrc =
                    (media.privateStoragePath && resolvedWizardPrivateUrls[media.privateStoragePath]) ||
                    media.src;
                  const flag = getRecommendationAttentionFlag(rec, countryCode);
                  return (
                    <div
                      key={rec.id}
                      className="rounded-2xl border border-[#DFDBD0] bg-white overflow-hidden flex flex-col"
                    >
                      <div className="relative aspect-[16/10] bg-[#ECE8DE] overflow-hidden">
                        <img
                          key={`wizard-preview-${countryCode}-${rec.id}-${media.privateStoragePath && resolvedWizardPrivateUrls[media.privateStoragePath] ? 'signed' : 'base'}`}
                          src={resolvedPreviewSrc}
                          alt={rec.title}
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            const img = e.currentTarget;
                            if (!img.dataset.fallbackApplied) {
                              img.dataset.fallbackApplied = '1';
                              img.src = STUDIO_NEUTRAL_MEDIA.landscapeCard;
                            }
                          }}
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
            <div className="flex flex-wrap items-center justify-end gap-3">
              {renderInlineContinueError()}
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
        const rootsIntegrityValid = dbReady?.roots_collection_integrity_valid === true;
        const missingMedia = dbReady ? dbReady.recommendations_missing_approved_media : 0;
        const requiredMediaCount = dbReady ? dbReady.required_approved_media_count : 30;
        const approvedDistinctMedia = dbReady ? dbReady.approved_distinct_media_count : 0;
        const rootsApprovedMedia = dbReady ? dbReady.roots_approved_media_count : 0;
        const mediaStandardReady = dbReady?.country_activation_media_ready === true;
        const missingMediaItems = dbReady?.missing_media_recommendations || [];
        const mediaProgressPct = Math.min(
          100,
          Math.round((approvedDistinctMedia / Math.max(1, requiredMediaCount)) * 100)
        );
        const mediaBlockerCounts: string[] = [];
        if (dbReady) {
          if (dbReady.media_missing_url_count > 0) mediaBlockerCounts.push(`${dbReady.media_missing_url_count} missing photo`);
          if (dbReady.media_placeholder_count > 0) mediaBlockerCounts.push(`${dbReady.media_placeholder_count} placeholder/stock`);
          if (dbReady.media_duplicate_count > 0) mediaBlockerCounts.push(`${dbReady.media_duplicate_count} duplicate`);
          if (dbReady.media_foreign_country_count > 0) mediaBlockerCounts.push(`${dbReady.media_foreign_country_count} foreign-country`);
          if (dbReady.media_missing_human_approval_count > 0) mediaBlockerCounts.push(`${dbReady.media_missing_human_approval_count} awaiting human approval`);
          if (dbReady.media_missing_provenance_count > 0) mediaBlockerCounts.push(`${dbReady.media_missing_provenance_count} missing provenance/rights`);
        }
        const activeTeamCount = dbReady ? dbReady.team_active_count : 0;
        const sentInvitesCount = dbReady ? dbReady.team_sent_invitations_count : 0;
        const revokedTeamCount = dbReady ? dbReady.team_revoked_count : 0;
        const preparedOnlyCount = teamSummary.prepared;

        const requiredTranslationsCount = dbReady?.translations_required_count ?? 30;
        const completeTranslationsCount = dbReady?.translations_complete_count ?? 0;
        const translations7LangReady = dbReady?.translations_ready === true;
        const missingTranslationItems = dbReady?.missing_translation_recommendations || [];
        const translationsProgressPct = Math.min(
          100,
          Math.round((completeTranslationsCount / Math.max(1, requiredTranslationsCount)) * 100)
        );

        const profileReady = Boolean(dbReady?.country_exists);
        const areasReady = areasCount > 0;
        // Require authoritative DB roots_collection_integrity_valid === true (fail closed if unavailable)
        const recsReady = isWizardRecommendationsReady(dbReady);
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
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        data-testid="readiness-areas-count"
                        className="text-xs font-semibold text-[#3B5728] tabular-nums"
                      >
                        {areasCount} saved
                      </span>
                      {!areasReady && (
                        <button
                          type="button"
                          data-testid="readiness-jump-step2-btn"
                          onClick={() => setStep(2)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#FAF9F5] border border-[#D4CFC3] hover:border-[#800020] text-xs font-semibold text-[#2D3025] cursor-pointer"
                        >
                          Add regions
                        </button>
                      )}
                    </div>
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
                          {recsTotal} drafts saved · {mandatoryRoots} of 5 mandatory Roots ({rootsCollectionMembers} in Roots collection{rootsIntegrityValid ? ' · verified' : ' · integrity not verified'}) · {missingMedia} photos awaiting review
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        data-testid="readiness-recs-count"
                        className="text-xs font-semibold text-[#1F2119] tabular-nums"
                      >
                        {recsTotal} / 30
                      </span>
                      {!recsReady && (
                        <button
                          type="button"
                          data-testid="readiness-jump-step3-btn"
                          onClick={() => setStep(3)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#FAF9F5] border border-[#D4CFC3] hover:border-[#800020] text-xs font-semibold text-[#2D3025] cursor-pointer"
                        >
                          Import / fix places
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Mandatory Country Media Standard Row (Principle 40) */}
                  <div
                    data-testid="readiness-media-standard-section"
                    className="py-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        {mediaStandardReady ? (
                          <CheckCircle2 size={18} className="text-[#5D6B3C] shrink-0 mt-0.5" />
                        ) : (
                          <AlertTriangle size={18} className="text-[#800020] shrink-0 mt-0.5" />
                        )}
                        <div>
                          <p className="font-semibold text-[#1F2119]">
                            Mandatory Country Media Standard
                          </p>
                          <p
                            data-testid="readiness-media-standard-detail"
                            className="text-xs text-[#4A4C40] mt-0.5"
                          >
                            {approvedDistinctMedia}/{requiredMediaCount} distinct human-approved hero photographs · {rootsApprovedMedia}/5 mandatory Roots covered
                            {mediaBlockerCounts.length > 0 ? ` · ${mediaBlockerCounts.join(' · ')}` : ''}
                          </p>
                        </div>
                      </div>
                      <span
                        data-testid="readiness-media-progress-ratio"
                        className={`text-xs font-semibold tabular-nums shrink-0 ${
                          mediaStandardReady ? 'text-[#3B5728]' : 'text-[#800020]'
                        }`}
                      >
                        {approvedDistinctMedia} / {requiredMediaCount} approved
                      </span>
                    </div>

                    <div className="pl-7 space-y-2.5">
                      <div className="w-full h-1.5 bg-[#ECE8DE] rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            mediaStandardReady ? 'bg-[#5D6B3C]' : 'bg-[#800020]'
                          }`}
                          style={{ width: `${mediaProgressPct}%` }}
                        />
                      </div>

                      <p className="text-[11.5px] text-[#5B5D51] leading-relaxed">
                        {mediaStandardReady
                          ? 'All 30 distinct, location-accurate hero photographs (including all 5 mandatory Roots) have verified provenance, usage rights, and explicit human approval.'
                          : 'Incomplete private drafts save normally. Country activation remains locked on the server until 30/30 distinct hero photographs (including all 5 mandatory Roots) have verified provenance, usage rights, and explicit human approval—with zero placeholders, duplicates, or foreign-country imagery.'}
                      </p>

                      {/* Direct In-Wizard Bridge to Existing Bulk Media ZIP Import & Creator Approval */}
                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        <button
                          type="button"
                          data-testid="wizard-step6-open-media-drawer-btn"
                          disabled={recsTotal === 0}
                          title={
                            recsTotal === 0
                              ? 'Import at least 1 saved draft place in Step 3 before attaching country photos'
                              : 'Open country media ZIP upload, visual preview, and Creator approval'
                          }
                          onClick={() => setShowStep6MediaDrawer((open) => !open)}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-white border border-[#800020] text-[#800020] hover:bg-[#800020] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          <FolderArchive size={14} />
                          <span>
                            {showStep6MediaDrawer
                              ? 'Hide country media ZIP import'
                              : `Upload & review ${displayCountryName} media ZIP`}
                          </span>
                        </button>
                        {recsTotal === 0 && (
                          <span className="text-[11px] text-[#6E6C60]">
                            Save at least 1 draft place in Step 3 first so media keys match saved records.
                          </span>
                        )}
                      </div>

                      {showStep6MediaDrawer && recsTotal > 0 && (
                        <div
                          data-testid="wizard-step6-media-drawer-container"
                          className="pt-2"
                        >
                          <StudioBulkMediaImportDrawer
                            activeCountryCode={countryCode.trim().toUpperCase()}
                            activeCountryName={displayCountryName}
                            countryRecommendations={draftPreviewRecs.filter(
                              (r) =>
                                String(r?.countryCode || '').trim().toUpperCase() ===
                                countryCode.trim().toUpperCase()
                            )}
                            readinessSummary={persistedReadiness}
                            approvingHumanLabel={approvingHumanLabel}
                            isCreator={isCreator}
                            canApproveMedia={effectiveCanApproveMedia}
                            onClose={() => setShowStep6MediaDrawer(false)}
                            onMediaCommitted={async () => {
                              const cc = countryCode.trim().toUpperCase();
                              await refreshPersistedReadiness(cc);
                              await handleLoadVisitorDraftPreview(cc);
                              await onCountryCreatedOrUpdated?.(cc as CountryIsoCode);
                            }}
                          />
                        </div>
                      )}

                      {missingMediaItems.length > 0 && (
                        <div
                          data-testid="readiness-missing-media-list"
                          className="rounded-xl border border-[#E5E0D5] bg-[#FAF9F5] overflow-hidden"
                        >
                          <div className="px-3.5 py-2 border-b border-[#E5E0D5] flex items-center justify-between text-[11px] font-semibold text-[#2D3025]">
                            <span>Missing or non-compliant photographs ({missingMediaItems.length})</span>
                            <span className="text-[#6E6C60] font-normal">Principle 40 · Human approval required</span>
                          </div>
                          <div className="max-h-52 overflow-y-auto divide-y divide-[#ECE8DE]">
                            {missingMediaItems.map((item) => (
                              <div
                                key={item.source_id}
                                className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="font-mono text-[11px] font-semibold text-[#2D3025] shrink-0">
                                    {item.source_id}
                                  </span>
                                  <span className="text-[#1F2119] truncate">
                                    {item.title_en}
                                  </span>
                                  {item.mandatory_roots && (
                                    <span className="text-[10px] font-semibold uppercase tracking-wide text-[#800020] shrink-0">
                                      ROOTS
                                    </span>
                                  )}
                                </div>
                                <span className="text-[11px] font-medium text-[#800020] shrink-0">
                                  {formatCountryMediaIssueLabel(item.issue_code)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Seven-Language Translation Readiness Row */}
                  <div
                    data-testid="readiness-7lang-section"
                    className="py-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        {translations7LangReady ? (
                          <CheckCircle2 size={18} className="text-[#5D6B3C] shrink-0 mt-0.5" />
                        ) : (
                          <AlertTriangle size={18} className="text-[#800020] shrink-0 mt-0.5" />
                        )}
                        <div>
                          <p className="font-semibold text-[#1F2119]">
                            Seven-Language Translation Standard
                          </p>
                          <p
                            data-testid="readiness-7lang-detail"
                            className="text-xs text-[#4A4C40] mt-0.5"
                          >
                            {completeTranslationsCount}/{requiredTranslationsCount} places complete across EN · SR · DE · ES · HU · RU · ZH
                          </p>
                        </div>
                      </div>
                      <span
                        data-testid="readiness-7lang-ratio"
                        className={`text-xs font-semibold tabular-nums shrink-0 ${
                          translations7LangReady ? 'text-[#3B5728]' : 'text-[#800020]'
                        }`}
                      >
                        {completeTranslationsCount} / {requiredTranslationsCount} complete
                      </span>
                    </div>

                    <div className="pl-7 space-y-2.5">
                      <div className="w-full h-1.5 bg-[#ECE8DE] rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            translations7LangReady ? 'bg-[#5D6B3C]' : 'bg-[#800020]'
                          }`}
                          style={{ width: `${translationsProgressPct}%` }}
                        />
                      </div>
                      <p className="text-[11.5px] text-[#5B5D51] leading-relaxed">
                        {translations7LangReady
                          ? 'All eligible recommendations have verified titles and descriptions across all 7 visitor languages.'
                          : 'Incomplete private drafts save normally. Public country activation stays locked on the server until all 7 visitor languages are completed by your team (Studio never fabricates missing translations).'}
                      </p>

                      {missingTranslationItems.length > 0 && (
                        <div className="rounded-xl border border-[#E5E0D5] bg-[#FAF9F5] overflow-hidden">
                          <div className="px-3.5 py-2 border-b border-[#E5E0D5] flex items-center justify-between text-[11px] font-semibold text-[#2D3025]">
                            <span>Places needing language completion ({missingTranslationItems.length})</span>
                            <span className="text-[#6E6C60] font-normal">7-language release gate</span>
                          </div>
                          <div className="max-h-40 overflow-y-auto divide-y divide-[#ECE8DE]">
                            {missingTranslationItems.map((item) => (
                              <div
                                key={item.source_id}
                                className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="font-mono text-[11px] font-semibold text-[#2D3025] shrink-0">
                                    {item.source_id}
                                  </span>
                                  <span className="text-[#1F2119] truncate">{item.title_en}</span>
                                </div>
                                <span className="font-mono text-[10.5px] font-medium text-[#800020] uppercase shrink-0">
                                  Missing: {(item.missing_languages || []).join(', ')}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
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
