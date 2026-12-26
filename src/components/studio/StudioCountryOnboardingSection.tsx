/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Package 2A.3 Final Studio Integration (Country Onboarding Section)
 * Governance Version: 1.2 (Creator-Controlled Country Onboarding)
 *
 * Reuses existing verified 2A.3a & 2A.3b components:
 *   - countryDraftImporter.ts (IDEMO-country-draft-v1 local + server preview & draft apply)
 *   - countryTeamProvisioner.ts (IDEMO-country-team-v1 local + server preview, apply & revoke)
 *   - recommendationsLoader.ts (loadRecommendations({ includeDraftsForCountryCode }))
 *   - studioCountryScopeService.ts (StudioCountryScopeResult / activeCountryCode)
 *
 * Security & Governance Invariants:
 *   - Draft-only editorial imports; never publishes or auto-approves media (Principle 40).
 *   - Team onboarding remains strictly separate from editorial JSON files.
 *   - Explicit Super Admin confirmation required before any database write;
 *     server-side enforcement via idemo_internal.user_is_super_admin(auth.uid()).
 *   - Zero visitor offline cache writes when previewing drafts.
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Globe,
  Upload,
  FileJson,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Eye,
  Users,
  Lock,
  RefreshCw,
  Ban,
  ArrowRight,
  Layers,
  XCircle,
} from 'lucide-react';
import { Recommendation } from '../../types';
import { CountryIsoCode, findCountryConfigStrict } from '../../config/countries';
import { StudioCountryScopeResult, StudioCountryAccessEntry } from '../../lib/studioCountryScopeService';
import { StudioTab, StudioUserSession } from './types';
import { getSupabaseClient } from '../../lib/supabaseClient';
import { loadRecommendations } from '../../lib/recommendationsLoader';
import {
  CountryDraftImportMode,
  CountryDraftPayloadV1,
  LocalDraftValidationResult,
  validateCountryDraftV1Locally,
  previewCountryDraftImportViaSupabase,
  applyCountryDraftImportViaSupabase,
} from '../../lib/countryDraftImporter';
import {
  CountryStudioTeamConfigV1,
  LocalTeamValidationResult,
  validateCountryTeamConfigLocally,
  previewCountryTeamProvisioningViaSupabase,
  applyCountryTeamProvisioningViaSupabase,
  revokeCountryTeamAccessViaSupabase,
} from '../../lib/countryTeamProvisioner';
import {
  DEFAULT_UNDEPLOYED_2A3_CAPABILITIES,
  Studio2a3BackendCapabilities,
  probeStudio2a3BackendAvailability,
} from '../../lib/countryOnboardingSelfService';

export interface StudioCountryOnboardingSectionProps {
  session?: StudioUserSession;
  activeCountryCode: CountryIsoCode;
  countryScope?: StudioCountryScopeResult;
  onSelectCountry?: (code: CountryIsoCode) => void;
  onRefreshCountryScope?: () => Promise<void> | void;
  onDraftCatalogLoaded?: (countryCode: CountryIsoCode, recs: Recommendation[]) => void;
  onNavigateTab?: (tab: StudioTab, itemId?: string) => void;
}

type OnboardingSubTab = 'draft-import' | 'team-provisioning';

interface DraftPreviewServerResult {
  success?: boolean;
  valid?: boolean;
  error?: string;
  country_code?: string;
  import_mode?: string;
  summary?: {
    total?: number;
    roots_count?: number;
    to_create?: number;
    to_update?: number;
    skipped_published?: number;
  };
  blocking_errors?: Array<{ key?: string; code?: string; message?: string }>;
  review_warnings?: Array<{ key?: string; code?: string; message?: string }>;
}

interface DraftApplyServerResult {
  success?: boolean;
  applied?: boolean;
  error?: string;
  country_code?: string;
  import_mode?: string;
  batch_id?: string;
  created?: number;
  updated?: number;
  roots_collection_id?: string | null;
  review_warnings?: Array<{ key?: string; code?: string; message?: string }>;
}

interface TeamPreviewItemRow {
  email: string;
  assigned_role: string;
  can_publish_public: boolean;
  auth_user_id?: string | null;
  status?: 'ready_to_grant' | 'update_grant' | 'invite_required' | string;
}

interface TeamPreviewServerResult {
  success?: boolean;
  valid?: boolean;
  ready_to_apply?: boolean;
  error?: string;
  country_code?: string;
  summary?: {
    total?: number;
    ready_to_grant?: number;
    to_update?: number;
    invite_required?: number;
  };
  invites_required_emails?: string[];
  items?: TeamPreviewItemRow[];
  blocking_errors?: Array<{ email?: string; code?: string; message?: string }>;
}

interface TeamApplyServerResult {
  success?: boolean;
  applied?: boolean;
  error?: string;
  country_code?: string;
  created?: number;
  updated?: number;
  default_publication_authority?: boolean;
  provisioned_roles?: Array<{
    auth_user_id: string;
    assigned_role: string;
    can_publish_public: boolean;
  }>;
}

function stableFingerprint(countryCode: string, mode: string, rawJson: string): string {
  return `${countryCode}::${mode}::${rawJson.trim()}`;
}

export function StudioCountryOnboardingSection({
  session,
  activeCountryCode,
  countryScope,
  onSelectCountry,
  onRefreshCountryScope,
  onDraftCatalogLoaded,
  onNavigateTab,
}: StudioCountryOnboardingSectionProps) {
  const isSuperAdmin =
    session?.role === 'Super Admin' || Boolean(countryScope?.isSuperAdmin);

  const allowedCountries: StudioCountryAccessEntry[] =
    countryScope?.allowedCountries || [];

  const activeAccess = allowedCountries.find(
    (c) => c.countryCode === activeCountryCode
  );
  const activeCountryMeta = findCountryConfigStrict(activeCountryCode);

  const [subTab, setSubTab] = useState<OnboardingSubTab>('draft-import');

  // --- Draft Configuration & Editorial Import State ---
  const [importMode, setImportMode] = useState<CountryDraftImportMode>('full_30');
  const [draftJsonText, setDraftJsonText] = useState<string>('');
  const [draftFileName, setDraftFileName] = useState<string>('');
  const [draftParseError, setDraftParseError] = useState<string | null>(null);
  const [localDraftValidation, setLocalDraftValidation] =
    useState<LocalDraftValidationResult | null>(null);
  const [serverDraftPreview, setServerDraftPreview] =
    useState<DraftPreviewServerResult | null>(null);
  const [previewedDraftFingerprint, setPreviewedDraftFingerprint] =
    useState<string>('');
  const [isPreviewingDraft, setIsPreviewingDraft] = useState(false);

  const [superAdminImportConfirmed, setSuperAdminImportConfirmed] =
    useState(false);
  const [isApplyingDraft, setIsApplyingDraft] = useState(false);
  const [draftApplyReceipt, setDraftApplyReceipt] =
    useState<DraftApplyServerResult | null>(null);

  // --- Draft Recommendation Preview (via includeDraftsForCountryCode) ---
  const [draftPreviewRecs, setDraftPreviewRecs] = useState<Recommendation[]>([]);
  const [draftPreviewSource, setDraftPreviewSource] = useState<string>('');
  const [draftPreviewLoadedAt, setDraftPreviewLoadedAt] = useState<string>('');
  const [draftPreviewError, setDraftPreviewError] = useState<string | null>(null);
  const [isLoadingDraftPreview, setIsLoadingDraftPreview] = useState(false);

  // --- Optional Country Config JSON Inspector (read-only) ---
  const [configInspectJson, setConfigInspectJson] = useState<Record<string, any> | null>(null);
  const [configInspectFileName, setConfigInspectFileName] = useState<string>('');
  const [configInspectError, setConfigInspectError] = useState<string | null>(null);

  // --- Country Studio Team Provisioning State (Strictly Separate) ---
  const [teamJsonText, setTeamJsonText] = useState<string>('');
  const [teamFileName, setTeamFileName] = useState<string>('');
  const [teamParseError, setTeamParseError] = useState<string | null>(null);
  const [localTeamValidation, setLocalTeamValidation] =
    useState<LocalTeamValidationResult | null>(null);
  const [serverTeamPreview, setServerTeamPreview] =
    useState<TeamPreviewServerResult | null>(null);
  const [previewedTeamFingerprint, setPreviewedTeamFingerprint] =
    useState<string>('');
  const [isPreviewingTeam, setIsPreviewingTeam] = useState(false);

  const [superAdminTeamConfirmed, setSuperAdminTeamConfirmed] = useState(false);
  const [isApplyingTeam, setIsApplyingTeam] = useState(false);
  const [teamApplyReceipt, setTeamApplyReceipt] =
    useState<TeamApplyServerResult | null>(null);
  const [revokedUserIds, setRevokedUserIds] = useState<Record<string, string>>({});
  const [revokingUserId, setRevokingUserId] = useState<string | null>(null);
  const [teamActionFeedback, setTeamActionFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const draftFileInputRef = useRef<HTMLInputElement | null>(null);
  const configFileInputRef = useRef<HTMLInputElement | null>(null);
  const teamFileInputRef = useRef<HTMLInputElement | null>(null);
  const [backendCaps, setBackendCaps] = useState<Studio2a3BackendCapabilities>(
    DEFAULT_UNDEPLOYED_2A3_CAPABILITIES
  );

  useEffect(() => {
    let cancelled = false;
    void probeStudio2a3BackendAvailability(getSupabaseClient()).then((caps) => {
      if (!cancelled) setBackendCaps(caps);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Reset confirmation and stale previews whenever country changes
  useEffect(() => {
    setServerDraftPreview(null);
    setLocalDraftValidation(null);
    setPreviewedDraftFingerprint('');
    setSuperAdminImportConfirmed(false);
    setDraftApplyReceipt(null);
    setDraftPreviewRecs([]);
    setDraftPreviewSource('');
    setDraftPreviewLoadedAt('');
    setDraftPreviewError(null);

    setServerTeamPreview(null);
    setLocalTeamValidation(null);
    setPreviewedTeamFingerprint('');
    setSuperAdminTeamConfirmed(false);
    setTeamApplyReceipt(null);
    setRevokedUserIds({});
    setTeamActionFeedback(null);
  }, [activeCountryCode]);

  const currentDraftFingerprint = useMemo(
    () => stableFingerprint(activeCountryCode, importMode, draftJsonText),
    [activeCountryCode, importMode, draftJsonText]
  );

  const isDraftPreviewFresh =
    Boolean(previewedDraftFingerprint) &&
    previewedDraftFingerprint === currentDraftFingerprint &&
    Boolean(serverDraftPreview?.valid);

  const currentTeamFingerprint = useMemo(
    () => stableFingerprint(activeCountryCode, 'team', teamJsonText),
    [activeCountryCode, teamJsonText]
  );

  const isTeamPreviewFresh =
    Boolean(previewedTeamFingerprint) &&
    previewedTeamFingerprint === currentTeamFingerprint &&
    Boolean(serverTeamPreview?.valid) &&
    serverTeamPreview?.ready_to_apply !== false;

  const parsedDraftPreviewItems = useMemo(() => {
    if (!draftJsonText.trim()) return [];
    try {
      const obj = JSON.parse(draftJsonText);
      return Array.isArray(obj?.recommendations) ? obj.recommendations : [];
    } catch {
      return [];
    }
  }, [draftJsonText]);

  const serviceAreaBadges = useMemo(() => {
    const fromInspect = Array.isArray(configInspectJson?.serviceAreas)
      ? configInspectJson.serviceAreas.map((s: any) => String(s.code || s.id || '')).filter(Boolean)
      : [];
    if (fromInspect.length > 0) return fromInspect;
    const fromScopeCfg = Array.isArray(activeAccess?.config?.serviceAreas)
      ? activeAccess.config.serviceAreas.map((s: any) => String(s.code || s.id || '')).filter(Boolean)
      : [];
    if (fromScopeCfg.length > 0) return fromScopeCfg;
    const fromMeta = (activeCountryMeta?.serviceAreas || []).map((s) => s.nameEn);
    if (fromMeta.length > 0) return fromMeta;
    const fromLoaded = Array.from(
      new Set(draftPreviewRecs.map((r) => r.serviceAreaId).filter(Boolean) as string[])
    );
    return fromLoaded;
  }, [configInspectJson, activeAccess, activeCountryMeta, draftPreviewRecs]);

  const handleReadJsonFile = (
    file: File | undefined,
    onLoaded: (text: string, name: string) => void,
    onError: (msg: string) => void
  ) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      onLoaded(text, file.name);
    };
    reader.onerror = () => onError('Failed to read selected JSON file.');
    reader.readAsText(file);
  };

  const handleLoadDraftPreview = async () => {
    setIsLoadingDraftPreview(true);
    setDraftPreviewError(null);
    try {
      const res = await loadRecommendations({
        includeDraftsForCountryCode: activeCountryCode,
      });
      const loaded = Array.isArray(res?.data) ? res.data : [];
      setDraftPreviewRecs(loaded);
      setDraftPreviewSource((res as { source?: string })?.source || 'supabase');
      setDraftPreviewLoadedAt(new Date().toISOString());
      onDraftCatalogLoaded?.(activeCountryCode, loaded);
    } catch (err: any) {
      setDraftPreviewError(
        err?.message || `Failed to load draft preview for ${activeCountryCode}.`
      );
    } finally {
      setIsLoadingDraftPreview(false);
    }
  };

  const handleValidateAndPreviewDraft = async () => {
    setDraftParseError(null);
    setDraftApplyReceipt(null);
    setSuperAdminImportConfirmed(false);

    if (!draftJsonText.trim()) {
      setDraftParseError('Upload or paste an IDEMO-country-draft-v1 JSON payload first.');
      setLocalDraftValidation(null);
      setServerDraftPreview(null);
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(draftJsonText);
    } catch (err: any) {
      setDraftParseError(`Invalid JSON syntax: ${err?.message || 'Parse error'}`);
      setLocalDraftValidation(null);
      setServerDraftPreview(null);
      return;
    }

    const localRes = validateCountryDraftV1Locally(
      activeCountryCode,
      parsed,
      importMode
    );
    setLocalDraftValidation(localRes);

    const supabase = getSupabaseClient();
    if (!supabase || !backendCaps.draftImportRpcReady) {
      setServerDraftPreview({
        success: false,
        valid: false,
        error: !supabase ? 'SUPABASE_NOT_CONFIGURED' : 'BACKEND_FUNCTIONS_PENDING',
        blocking_errors: [
          {
            code: !supabase ? 'SUPABASE_NOT_CONFIGURED' : 'BACKEND_FUNCTIONS_PENDING',
            message: !supabase
              ? 'Supabase client is not configured for authoritative server preview.'
              : 'Package 2A.3 database import functions are not deployed in this environment yet. Local validation ran above; server import remains disabled.',
          },
        ],
      });
      return;
    }

    setIsPreviewingDraft(true);
    try {
      const srv = await previewCountryDraftImportViaSupabase(
        supabase as any,
        activeCountryCode,
        parsed as CountryDraftPayloadV1,
        importMode
      );
      setServerDraftPreview(srv);
      if (srv?.valid && localRes.valid) {
        setPreviewedDraftFingerprint(currentDraftFingerprint);
      } else {
        setPreviewedDraftFingerprint('');
      }
    } catch (err: any) {
      setServerDraftPreview({
        success: false,
        valid: false,
        error: err?.message || 'PREVIEW_RPC_FAILED',
      });
      setPreviewedDraftFingerprint('');
    } finally {
      setIsPreviewingDraft(false);
    }
  };

  const handleConfirmAndApplyDraftImport = async () => {
    if (
      !isSuperAdmin ||
      !isDraftPreviewFresh ||
      !superAdminImportConfirmed ||
      !backendCaps.draftImportRpcReady
    ) {
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) return;

    let parsed: CountryDraftPayloadV1;
    try {
      parsed = JSON.parse(draftJsonText) as CountryDraftPayloadV1;
    } catch {
      setDraftParseError('JSON changed and could not be parsed. Re-run preview.');
      return;
    }

    setIsApplyingDraft(true);
    setDraftApplyReceipt(null);
    try {
      const res = await applyCountryDraftImportViaSupabase(
        supabase as any,
        activeCountryCode,
        parsed,
        importMode
      );
      setDraftApplyReceipt(res);
      setSuperAdminImportConfirmed(false);
      if (res?.success && res?.applied) {
        await handleLoadDraftPreview();
        await onRefreshCountryScope?.();
      }
    } catch (err: any) {
      setDraftApplyReceipt({
        success: false,
        applied: false,
        error: err?.message || 'APPLY_RPC_FAILED',
      });
    } finally {
      setIsApplyingDraft(false);
    }
  };

  const handleValidateAndPreviewTeam = async () => {
    setTeamParseError(null);
    setTeamApplyReceipt(null);
    setTeamActionFeedback(null);
    setSuperAdminTeamConfirmed(false);

    if (!teamJsonText.trim()) {
      setTeamParseError('Upload or paste an IDEMO-country-team-v1 JSON configuration first.');
      setLocalTeamValidation(null);
      setServerTeamPreview(null);
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(teamJsonText);
    } catch (err: any) {
      setTeamParseError(`Invalid JSON syntax: ${err?.message || 'Parse error'}`);
      setLocalTeamValidation(null);
      setServerTeamPreview(null);
      return;
    }

    const localRes = validateCountryTeamConfigLocally(activeCountryCode, parsed);
    setLocalTeamValidation(localRes);

    const supabase = getSupabaseClient();
    if (!supabase || !backendCaps.teamProvisioningRpcReady) {
      setServerTeamPreview({
        success: false,
        valid: false,
        error: !supabase ? 'SUPABASE_NOT_CONFIGURED' : 'BACKEND_FUNCTIONS_PENDING',
        blocking_errors: [
          {
            code: !supabase ? 'SUPABASE_NOT_CONFIGURED' : 'BACKEND_FUNCTIONS_PENDING',
            message: !supabase
              ? 'Supabase client is not configured.'
              : 'Package 2A.3 team provisioning database functions are not deployed in this environment yet.',
          },
        ],
      });
      return;
    }

    setIsPreviewingTeam(true);
    try {
      const { data, error } = await previewCountryTeamProvisioningViaSupabase(
        supabase as any,
        activeCountryCode,
        parsed as CountryStudioTeamConfigV1
      );
      const srv = (error
        ? { success: false, valid: false, error }
        : data) as TeamPreviewServerResult;
      setServerTeamPreview(srv);
      if (srv?.valid && localRes.valid) {
        setPreviewedTeamFingerprint(currentTeamFingerprint);
      } else {
        setPreviewedTeamFingerprint('');
      }
    } catch (err: any) {
      setServerTeamPreview({
        success: false,
        valid: false,
        error: err?.message || 'TEAM_PREVIEW_RPC_FAILED',
      });
      setPreviewedTeamFingerprint('');
    } finally {
      setIsPreviewingTeam(false);
    }
  };

  const handleConfirmAndApplyTeam = async () => {
    if (
      !isSuperAdmin ||
      !isTeamPreviewFresh ||
      !superAdminTeamConfirmed ||
      !backendCaps.teamProvisioningRpcReady
    ) {
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) return;

    let parsed: CountryStudioTeamConfigV1;
    try {
      parsed = JSON.parse(teamJsonText) as CountryStudioTeamConfigV1;
    } catch {
      setTeamParseError('Team JSON changed and could not be parsed. Re-run preview.');
      return;
    }

    setIsApplyingTeam(true);
    setTeamApplyReceipt(null);
    setTeamActionFeedback(null);
    try {
      const { data, error } = await applyCountryTeamProvisioningViaSupabase(
        supabase as any,
        activeCountryCode,
        parsed
      );
      const res = (error
        ? { success: false, applied: false, error }
        : data) as TeamApplyServerResult;
      setTeamApplyReceipt(res);
      setSuperAdminTeamConfirmed(false);
      if (res?.success && res?.applied) {
        setTeamActionFeedback({
          type: 'success',
          text: `Provisioned ${res.created ?? 0} new and updated ${res.updated ?? 0} existing country-scoped Studio role(s) for ${activeCountryCode} (can_publish_public = FALSE; audit logged).`,
        });
      }
    } catch (err: any) {
      setTeamApplyReceipt({
        success: false,
        applied: false,
        error: err?.message || 'TEAM_APPLY_RPC_FAILED',
      });
    } finally {
      setIsApplyingTeam(false);
    }
  };

  const handleRevokeMember = async (authUserId: string, email: string) => {
    if (!isSuperAdmin || !authUserId || !backendCaps.teamProvisioningRpcReady) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;

    setRevokingUserId(authUserId);
    setTeamActionFeedback(null);
    try {
      const { data, error } = await revokeCountryTeamAccessViaSupabase(
        supabase as any,
        activeCountryCode,
        authUserId,
        `Super Admin Studio country onboarding revocation for ${email}`
      );
      const res = data as { success?: boolean; revoked?: boolean; error?: string } | null;
      if (error || !res?.success) {
        setTeamActionFeedback({
          type: 'error',
          text: error || res?.error || `Failed to revoke access for ${email}.`,
        });
      } else {
        setRevokedUserIds((prev) => ({ ...prev, [authUserId]: new Date().toISOString() }));
        setTeamActionFeedback({
          type: 'success',
          text: `Revoked ${activeCountryCode} Studio access for ${email} (audit logged).`,
        });
      }
    } catch (err: any) {
      setTeamActionFeedback({
        type: 'error',
        text: err?.message || `Failed to revoke access for ${email}.`,
      });
    } finally {
      setRevokingUserId(null);
    }
  };

  const combinedDraftBlockingErrors = useMemo(() => {
    const out: Array<{ key?: string; code: string; message: string }> = [];
    const seen = new Set<string>();
    for (const e of localDraftValidation?.blockingErrors || []) {
      const sig = `${e.key || ''}:${e.code}`;
      if (!seen.has(sig)) {
        seen.add(sig);
        out.push(e);
      }
    }
    for (const e of serverDraftPreview?.blocking_errors || []) {
      const code = e.code || 'SERVER_VALIDATION_ERROR';
      const sig = `${e.key || ''}:${code}`;
      if (!seen.has(sig)) {
        seen.add(sig);
        out.push({ key: e.key, code, message: e.message || code });
      }
    }
    if (serverDraftPreview?.error && out.length === 0) {
      out.push({ code: serverDraftPreview.error, message: serverDraftPreview.error });
    }
    return out;
  }, [localDraftValidation, serverDraftPreview]);

  const combinedTeamBlockingErrors = useMemo(() => {
    const out: Array<{ email?: string; code: string; message: string }> = [];
    const seen = new Set<string>();
    for (const e of localTeamValidation?.blockingErrors || []) {
      const sig = `${e.email || ''}:${e.code}`;
      if (!seen.has(sig)) {
        seen.add(sig);
        out.push(e);
      }
    }
    for (const e of serverTeamPreview?.blocking_errors || []) {
      const code = e.code || 'SERVER_VALIDATION_ERROR';
      const sig = `${e.email || ''}:${code}`;
      if (!seen.has(sig)) {
        seen.add(sig);
        out.push({ email: e.email, code, message: e.message || code });
      }
    }
    if (serverTeamPreview?.error && out.length === 0) {
      out.push({ code: serverTeamPreview.error, message: serverTeamPreview.error });
    }
    return out;
  }, [localTeamValidation, serverTeamPreview]);

  return (
    <section
      aria-label="Creator Country Onboarding & Draft Import"
      data-testid="studio-country-onboarding-section"
      className="bg-white border border-[#E5E3DB] rounded-3xl p-6 shadow-xs space-y-6"
    >
      {/* Header & Country Workspace Context */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-[#E5E3DB] pb-5">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-widest font-bold text-[#8A1F1F] block">
            PACKAGE 2A.3 · CREATOR-CONTROLLED COUNTRY ONBOARDING
          </span>
          <h2 className="font-serif text-xl font-bold text-[#1E2E20] mt-0.5 flex items-center gap-2">
            <Globe size={18} className="text-[#C5A059]" />
            <span>Country Draft Configuration, Import &amp; Team Provisioning</span>
          </h2>
          <p className="text-xs text-[#8C8A7D] mt-1 max-w-3xl">
            Validate and import <code className="font-mono text-[#1E2E20]">IDEMO-country-draft-v1</code> editorial packages as drafts, inspect them via <code className="font-mono text-[#1E2E20]">includeDraftsForCountryCode</code>, and provision country-scoped Studio teams separately via <code className="font-mono text-[#1E2E20]">IDEMO-country-team-v1</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <span
            className={`px-3 py-1.5 rounded-xl font-mono text-[10px] font-bold uppercase border flex items-center gap-1.5 ${
              isSuperAdmin
                ? 'bg-[#23251E] text-[#F3E2B8] border-[#23251E]'
                : 'bg-[#FAF9F5] text-[#57534E] border-[#E5E3DB]'
            }`}
          >
            <ShieldCheck size={13} className="text-[#C5A059]" />
            <span>{isSuperAdmin ? 'Super Admin Authorized' : 'Read-Only (Super Admin Required)'}</span>
          </span>
        </div>
      </div>

      {/* Step 1: Country Selection & Draft Configuration */}
      <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#E5E3DB] space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <label
              htmlFor="onboarding-country-select"
              className="text-[10px] font-mono uppercase tracking-wider font-bold text-[#57534E]"
            >
              1. Target Country Workspace
            </label>
            {allowedCountries.length > 0 ? (
              <select
                id="onboarding-country-select"
                data-testid="onboarding-country-select"
                value={activeCountryCode}
                onChange={(e) => onSelectCountry?.(e.target.value as CountryIsoCode)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#E5E3DB] text-xs font-mono font-bold text-[#1E2E20] outline-none focus:border-[#23251E] cursor-pointer"
              >
                {allowedCountries.map((c) => (
                  <option key={c.countryCode} value={c.countryCode}>
                    {c.countryCode} — {c.nameEn} ({c.publicLaunchStatus}
                    {c.isTestCountry ? ' · TEST' : ''})
                  </option>
                ))}
              </select>
            ) : (
              <span className="px-3 py-2 rounded-xl bg-white border border-[#E5E3DB] text-xs font-mono font-bold text-[#1E2E20]">
                {activeCountryCode} — {activeCountryMeta?.name.en || activeCountryCode}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={configFileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              data-testid="country-config-file-input"
              onChange={(e) =>
                handleReadJsonFile(
                  e.target.files?.[0],
                  (text, name) => {
                    try {
                      const obj = JSON.parse(text);
                      setConfigInspectJson(obj);
                      setConfigInspectFileName(name);
                      setConfigInspectError(null);
                    } catch (err: any) {
                      setConfigInspectError(err?.message || 'Invalid country config JSON.');
                    }
                  },
                  (msg) => setConfigInspectError(msg)
                )
              }
            />
            <button
              type="button"
              onClick={() => configFileInputRef.current?.click()}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#E5E3DB] hover:border-[#23251E] text-[#1E2E20] font-mono text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <FileJson size={14} className="text-[#C5A059]" />
              <span>Inspect Config JSON</span>
            </button>
          </div>
        </div>

        {/* Live Draft Configuration Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
          <div className="p-3 rounded-xl bg-white border border-[#E5E3DB]">
            <span className="text-[9.5px] uppercase text-[#8C8A7D] block">Launch Status</span>
            <span
              data-testid="country-launch-status"
              className="font-bold text-[#B45309] block mt-0.5"
            >
              {activeAccess?.publicLaunchStatus || activeCountryMeta?.publicLaunchStatus || 'STUDIO_DRAFT'}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-white border border-[#E5E3DB]">
            <span className="text-[9.5px] uppercase text-[#8C8A7D] block">Direct Publish</span>
            <span className="font-bold text-[#1E2E20] block mt-0.5">
              {activeAccess?.allowFranchiseDirectPublish ? 'ENABLED' : 'DISABLED (GROUP LOCK)'}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-white border border-[#E5E3DB]">
            <span className="text-[9.5px] uppercase text-[#8C8A7D] block">Isolation Mode</span>
            <span className="font-bold text-[#1E2E20] block mt-0.5">
              {activeAccess?.isTestCountry || activeCountryMeta?.isTestCountry
                ? 'TEST · ZERO VISITOR ACCESS'
                : 'STUDIO SCOPED'}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-white border border-[#E5E3DB]">
            <span className="text-[9.5px] uppercase text-[#8C8A7D] block">Currency / Hub</span>
            <span className="font-bold text-[#1E2E20] block mt-0.5 truncate">
              {configInspectJson?.currency_code || activeCountryMeta?.currencyCode || 'EUR'} ·{' '}
              {configInspectJson?.config?.capitalHub?.name?.en ||
                activeCountryMeta?.capitalHub?.name?.en ||
                activeAccess?.nameEn ||
                activeCountryCode}
            </span>
          </div>
        </div>

        {serviceAreaBadges.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
            <span className="text-[#8C8A7D] font-bold uppercase text-[10px] mr-1">
              Configured Service Areas ({serviceAreaBadges.length}):
            </span>
            {serviceAreaBadges.map((sa) => (
              <span
                key={sa}
                className="px-2.5 py-1 rounded-lg bg-white border border-[#E5E3DB] text-[#1E2E20]"
              >
                {sa}
              </span>
            ))}
          </div>
        )}

        {configInspectFileName && configInspectJson && (
          <div className="p-3 rounded-xl bg-white border border-[#C5A059]/60 text-[11px] font-mono text-[#1E2E20] flex flex-wrap items-center justify-between gap-2">
            <span>
              Inspected config: <strong>{configInspectFileName}</strong> · code=
              <strong>{String(configInspectJson.code || '')}</strong> · slug=
              <strong>{String(configInspectJson.slug || '')}</strong> · status=
              <strong>{String(configInspectJson.public_launch_status || 'STUDIO_DRAFT')}</strong>
            </span>
            {String(configInspectJson.code || '').toUpperCase() !== activeCountryCode && (
              <span className="text-[#8A1F1F] font-bold">
                Warning: Config code does not match selected workspace ({activeCountryCode})
              </span>
            )}
          </div>
        )}
        {configInspectError && (
          <div className="p-3 rounded-xl bg-[#FFEBEE] border border-[#FFCDD2] text-xs font-mono text-[#C62828]">
            {configInspectError}
          </div>
        )}
      </div>

      {/* Mode Switcher: Editorial Draft Import vs Separate Studio Team Provisioning */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#E5E3DB] pb-3">
        <button
          type="button"
          data-testid="tab-draft-import"
          onClick={() => setSubTab('draft-import')}
          className={`min-h-[44px] px-4 py-2 rounded-xl font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-colors ${
            subTab === 'draft-import'
              ? 'bg-[#23251E] text-white'
              : 'bg-[#FAF9F5] text-[#57534E] border border-[#E5E3DB] hover:border-[#23251E]'
          }`}
        >
          <Layers size={14} className={subTab === 'draft-import' ? 'text-[#C5A059]' : ''} />
          <span>Editorial Draft Import (IDEMO-country-draft-v1)</span>
        </button>

        <button
          type="button"
          data-testid="tab-team-provisioning"
          onClick={() => setSubTab('team-provisioning')}
          className={`min-h-[44px] px-4 py-2 rounded-xl font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-colors ${
            subTab === 'team-provisioning'
              ? 'bg-[#23251E] text-white'
              : 'bg-[#FAF9F5] text-[#57534E] border border-[#E5E3DB] hover:border-[#23251E]'
          }`}
        >
          <Users size={14} className={subTab === 'team-provisioning' ? 'text-[#C5A059]' : ''} />
          <span>Studio Team Provisioning (IDEMO-country-team-v1)</span>
        </button>
      </div>

      {/* SUB-TAB 1: EDITORIAL DRAFT IMPORT & PREVIEW */}
      {subTab === 'draft-import' && (
        <div className="space-y-5">
          {/* Step 2: Upload or Paste JSON */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-serif font-bold text-base text-[#1E2E20]">
                  2. Upload or Paste Editorial Draft JSON
                </h3>
                <p className="text-xs text-[#8C8A7D]">
                  Imports strictly as unpublished drafts. Existing approved media (Principle 40) and published records are protected.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Draft Import Mode"
                  data-testid="draft-import-mode-select"
                  value={importMode}
                  onChange={(e) => {
                    setImportMode(e.target.value as CountryDraftImportMode);
                    setSuperAdminImportConfirmed(false);
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#E5E3DB] text-xs font-mono font-bold text-[#1E2E20] outline-none focus:border-[#23251E] cursor-pointer"
                >
                  <option value="full_30">full_30 — Full 30-Item Package (5 Mandatory ROOTS)</option>
                  <option value="patch_draft">patch_draft — Targeted Update (1–29 Drafts)</option>
                  <option value="single_test">single_test — Single ROOTS Smoke Draft</option>
                </select>

                <input
                  ref={draftFileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  data-testid="draft-json-file-input"
                  onChange={(e) =>
                    handleReadJsonFile(
                      e.target.files?.[0],
                      (text, name) => {
                        setDraftJsonText(text);
                        setDraftFileName(name);
                        setDraftParseError(null);
                        setDraftApplyReceipt(null);
                        setSuperAdminImportConfirmed(false);
                      },
                      (msg) => setDraftParseError(msg)
                    )
                  }
                />
                <button
                  type="button"
                  onClick={() => draftFileInputRef.current?.click()}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FAF9F5] border border-[#E5E3DB] hover:border-[#23251E] text-[#1E2E20] font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Upload size={14} className="text-[#C5A059]" />
                  <span>Upload JSON</span>
                </button>
              </div>
            </div>

            {draftFileName && (
              <div className="text-[11px] font-mono text-[#57534E] flex items-center justify-between bg-[#FAF9F5] px-3 py-2 rounded-xl border border-[#E5E3DB]">
                <span>
                  Loaded file: <strong className="text-[#1E2E20]">{draftFileName}</strong> (
                  {parsedDraftPreviewItems.length} recommendation entries detected)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDraftJsonText('');
                    setDraftFileName('');
                    setLocalDraftValidation(null);
                    setServerDraftPreview(null);
                    setPreviewedDraftFingerprint('');
                    setSuperAdminImportConfirmed(false);
                  }}
                  className="text-[#8A1F1F] hover:underline font-bold cursor-pointer"
                >
                  Clear
                </button>
              </div>
            )}

            <textarea
              data-testid="draft-json-textarea"
              value={draftJsonText}
              onChange={(e) => {
                setDraftJsonText(e.target.value);
                setDraftParseError(null);
                setSuperAdminImportConfirmed(false);
              }}
              rows={6}
              placeholder={`{\n  "format": "IDEMO-country-draft-v1",\n  "countryCode": "${activeCountryCode}",\n  "mode": "draft",\n  "recommendations": [ ... ]\n}`}
              className="w-full p-3.5 rounded-2xl bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] focus:bg-white font-mono text-xs text-[#1E2E20] outline-none resize-y"
            />

            {draftParseError && (
              <div className="p-3.5 rounded-2xl bg-[#FFEBEE] border border-[#FFCDD2] text-xs font-mono text-[#C62828] flex items-center gap-2">
                <XCircle size={15} className="shrink-0" />
                <span>{draftParseError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-testid="preview-draft-import-btn"
                disabled={isPreviewingDraft || !draftJsonText.trim()}
                onClick={() => void handleValidateAndPreviewDraft()}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#23251E] hover:bg-[#32352B] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
              >
                <Eye size={14} className="text-[#C5A059]" />
                <span>
                  {isPreviewingDraft
                    ? 'Validating on Server...'
                    : '3. Validate & Preview Draft Import'}
                </span>
              </button>

              <button
                type="button"
                data-testid="load-draft-preview-btn"
                disabled={isLoadingDraftPreview}
                onClick={() => void handleLoadDraftPreview()}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#E5E3DB] hover:border-[#23251E] text-[#1E2E20] font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
              >
                <RefreshCw size={14} className={isLoadingDraftPreview ? 'animate-spin text-[#C5A059]' : 'text-[#C5A059]'} />
                <span>Load Draft Preview ({activeCountryCode})</span>
              </button>
            </div>
          </div>

          {/* Step 3: Validation & Authoritative Preview Result */}
          {(localDraftValidation || serverDraftPreview) && (
            <div
              data-testid="draft-preview-panel"
              className={`p-5 rounded-2xl border space-y-4 ${
                isDraftPreviewFresh
                  ? 'bg-[#FAF9F5] border-[#2E7D32]/40'
                  : 'bg-[#FFF8E1]/60 border-[#FFE082]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {isDraftPreviewFresh ? (
                    <CheckCircle2 size={18} className="text-[#2E7D32]" />
                  ) : (
                    <AlertTriangle size={18} className="text-[#B45309]" />
                  )}
                  <h4 className="font-serif font-bold text-base text-[#1E2E20]">
                    Server Validation &amp; Pre-Import Preview (Zero Writes Executed)
                  </h4>
                </div>
                <span
                  data-testid="draft-preview-status-badge"
                  className={`px-3 py-1 rounded-lg font-mono text-[10px] font-bold uppercase border ${
                    isDraftPreviewFresh
                      ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9]'
                      : 'bg-[#FFEBEE] text-[#C62828] border-[#FFCDD2]'
                  }`}
                >
                  {isDraftPreviewFresh
                    ? 'PREVIEW VALID · READY FOR SUPER ADMIN'
                    : combinedDraftBlockingErrors.length > 0
                      ? `BLOCKED (${combinedDraftBlockingErrors.length} ERRORS)`
                      : 'RE-PREVIEW REQUIRED'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 font-mono text-xs">
                <div className="p-3 rounded-xl bg-white border border-[#E5E3DB]">
                  <span className="text-[9.5px] uppercase text-[#8C8A7D] block">Total Items</span>
                  <span data-testid="preview-total-count" className="text-lg font-bold text-[#1E2E20]">
                    {serverDraftPreview?.summary?.total ?? localDraftValidation?.total ?? 0}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-[#E5E3DB]">
                  <span className="text-[9.5px] uppercase text-[#8C8A7D] block">Mandatory ROOTS</span>
                  <span data-testid="preview-roots-count" className="text-lg font-bold text-[#8A1F1F]">
                    {serverDraftPreview?.summary?.roots_count ?? localDraftValidation?.rootsCount ?? 0}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-[#E5E3DB]">
                  <span className="text-[9.5px] uppercase text-[#8C8A7D] block">To Create</span>
                  <span data-testid="preview-create-count" className="text-lg font-bold text-[#2E7D32]">
                    {serverDraftPreview?.summary?.to_create ?? 0}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-[#E5E3DB]">
                  <span className="text-[9.5px] uppercase text-[#8C8A7D] block">To Update</span>
                  <span className="text-lg font-bold text-[#1E2E20]">
                    {serverDraftPreview?.summary?.to_update ?? 0}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-[#E5E3DB]">
                  <span className="text-[9.5px] uppercase text-[#8C8A7D] block">Review Warnings</span>
                  <span className="text-lg font-bold text-[#B45309]">
                    {serverDraftPreview?.review_warnings?.length ??
                      localDraftValidation?.reviewWarnings?.length ??
                      0}
                  </span>
                </div>
              </div>

              {combinedDraftBlockingErrors.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[#FFEBEE] border border-[#FFCDD2] space-y-1.5">
                  <span className="text-[10px] font-mono uppercase font-bold text-[#C62828] block">
                    Blocking Validation Errors
                  </span>
                  <ul className="space-y-1 text-xs font-mono text-[#B71C1C]">
                    {combinedDraftBlockingErrors.slice(0, 8).map((err, idx) => (
                      <li key={`${err.code}-${idx}`}>
                        {err.key ? `[${err.key}] ` : ''}
                        <strong>{err.code}</strong>: {err.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {parsedDraftPreviewItems.length > 0 && (
                <div className="overflow-x-auto rounded-xl border border-[#E5E3DB] bg-white">
                  <table className="w-full text-left border-collapse text-xs font-mono">
                    <thead>
                      <tr className="bg-[#FAF9F5] border-b border-[#E5E3DB] text-[10px] uppercase text-[#8C8A7D]">
                        <th className="px-3 py-2">Key</th>
                        <th className="px-3 py-2">Title (EN)</th>
                        <th className="px-3 py-2">Pillar / ROOTS</th>
                        <th className="px-3 py-2">Category</th>
                        <th className="px-3 py-2">Service Area</th>
                        <th className="px-3 py-2">Languages</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsedDraftPreviewItems.slice(0, 6).map((item: any, idx: number) => (
                        <tr
                          key={String(item?.key || idx)}
                          className="border-b border-[#E5E3DB]/60 last:border-b-0"
                        >
                          <td className="px-3 py-2 font-bold text-[#1E2E20]">{item?.key}</td>
                          <td className="px-3 py-2 font-sans font-medium text-[#1E2E20]">
                            {item?.translations?.en?.title || '—'}
                          </td>
                          <td className="px-3 py-2">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                item?.mandatoryRoots === true
                                  ? 'bg-[#8A1F1F]/10 text-[#8A1F1F]'
                                  : 'bg-[#FAF9F5] text-[#57534E]'
                              }`}
                            >
                              {item?.pillar || '—'}
                              {item?.mandatoryRoots === true ? ' · MANDATORY' : ''}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-[#57534E]">{item?.category || '—'}</td>
                          <td className="px-3 py-2 text-[#57534E]">{item?.serviceAreaId || '—'}</td>
                          <td className="px-3 py-2 text-[#1E2E20]">
                            {item?.translations && typeof item.translations === 'object'
                              ? Object.keys(item.translations).length
                              : 0}{' '}
                            langs
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {parsedDraftPreviewItems.length > 6 && (
                    <div className="px-3 py-2 bg-[#FAF9F5] text-[11px] font-mono text-[#8C8A7D] border-t border-[#E5E3DB]">
                      Showing 6 of {parsedDraftPreviewItems.length} draft recommendations in payload.
                    </div>
                  )}
                </div>
              )}

              {/* Step 4: Explicit Super Admin Confirmation Gate */}
              <div className="pt-3 border-t border-[#E5E3DB] space-y-3">
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#1E2E20] uppercase">
                  <Lock size={14} className="text-[#8A1F1F]" />
                  <span>4. Explicit Super Admin Import Confirmation</span>
                </div>

                {!isSuperAdmin ? (
                  <p className="text-xs font-mono text-[#8A1F1F]">
                    Super Admin authority is required to execute country draft imports.
                  </p>
                ) : (
                  <>
                    <label className="flex items-start gap-2.5 text-xs text-[#1E2E20] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        data-testid="confirm-draft-import-checkbox"
                        disabled={!isDraftPreviewFresh || isApplyingDraft}
                        checked={superAdminImportConfirmed}
                        onChange={(e) => setSuperAdminImportConfirmed(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[#23251E] cursor-pointer"
                      />
                      <span>
                        I confirm as <strong>Super Admin</strong> to import{' '}
                        <strong>
                          {serverDraftPreview?.summary?.total ?? 0} draft recommendation(s)
                        </strong>{' '}
                        into <strong>{activeCountryCode}</strong> (<code className="font-mono">{importMode}</code>).
                        Records remain unpublished drafts; approved media and published records remain untouched.
                      </span>
                    </label>

                    <button
                      type="button"
                      data-testid="confirm-draft-import-btn"
                      disabled={
                        !isDraftPreviewFresh ||
                        !superAdminImportConfirmed ||
                        isApplyingDraft ||
                        !backendCaps.draftImportRpcReady
                      }
                      onClick={() => void handleConfirmAndApplyDraftImport()}
                      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#8A1F1F] hover:bg-[#6E1717] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <ShieldCheck size={15} className="text-[#F3E2B8]" />
                      <span>
                        {isApplyingDraft
                          ? 'Importing Drafts...'
                          : !backendCaps.draftImportRpcReady
                            ? 'Import Disabled (Backend Pending)'
                            : `Confirm & Import Drafts to ${activeCountryCode}`}
                      </span>
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Authoritative Import Receipt */}
          {draftApplyReceipt && (
            <div
              data-testid="draft-apply-receipt"
              className={`p-4 rounded-2xl border font-mono text-xs space-y-2 ${
                draftApplyReceipt.success && draftApplyReceipt.applied
                  ? 'bg-[#E8F5E9] border-[#A5D6A7] text-[#1B5E20]'
                  : 'bg-[#FFEBEE] border-[#FFCDD2] text-[#C62828]'
              }`}
            >
              <div className="font-bold flex items-center gap-2">
                {draftApplyReceipt.success && draftApplyReceipt.applied ? (
                  <CheckCircle2 size={16} />
                ) : (
                  <XCircle size={16} />
                )}
                <span>
                  {draftApplyReceipt.success && draftApplyReceipt.applied
                    ? `Draft Import Applied to ${draftApplyReceipt.country_code || activeCountryCode}`
                    : `Draft Import Rejected: ${draftApplyReceipt.error || 'UNKNOWN_ERROR'}`}
                </span>
              </div>
              {draftApplyReceipt.success && draftApplyReceipt.applied && (
                <div className="flex flex-wrap gap-4 text-[11px]">
                  <span>Created: <strong>{draftApplyReceipt.created ?? 0}</strong></span>
                  <span>Updated: <strong>{draftApplyReceipt.updated ?? 0}</strong></span>
                  {draftApplyReceipt.roots_collection_id && (
                    <span>
                      Signature Collection:{' '}
                      <strong>{draftApplyReceipt.roots_collection_id}</strong>
                    </span>
                  )}
                  {draftApplyReceipt.batch_id && (
                    <span>Batch: <strong>{draftApplyReceipt.batch_id}</strong></span>
                  )}
                  <span>Audit Log: <strong>RECORDED</strong></span>
                </div>
              )}
            </div>
          )}

          {/* Step 5: Draft Recommendation Preview (via includeDraftsForCountryCode) */}
          <div
            data-testid="draft-recommendations-preview-panel"
            className="p-5 rounded-2xl bg-[#FAF9F5] border border-[#E5E3DB] space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest font-bold text-[#8C8A7D] block">
                  5. STUDIO DRAFT PREVIEW · includeDraftsForCountryCode: &apos;{activeCountryCode}&apos;
                </span>
                <h4 className="font-serif font-bold text-base text-[#1E2E20] mt-0.5">
                  Loaded Draft Recommendations ({draftPreviewRecs.length})
                </h4>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-white border border-[#E5E3DB] font-mono text-[10px] font-bold text-[#2E7D32]">
                  Visitor Offline Cache: 0 Drafts Written
                </span>
                {draftPreviewRecs.length > 0 && onNavigateTab && (
                  <button
                    type="button"
                    data-testid="open-drafts-in-recommendations-btn"
                    onClick={() => onNavigateTab('recommendations', draftPreviewRecs[0]?.id)}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#23251E] hover:bg-[#32352B] text-white font-mono text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <span>Open in Studio Recommendations</span>
                    <ArrowRight size={13} className="text-[#C5A059]" />
                  </button>
                )}
              </div>
            </div>

            {draftPreviewError && (
              <div className="p-3 rounded-xl bg-[#FFEBEE] border border-[#FFCDD2] text-xs font-mono text-[#C62828]">
                {draftPreviewError}
              </div>
            )}

            {draftPreviewRecs.length === 0 ? (
              <p className="text-xs font-mono text-[#8C8A7D]">
                No drafts loaded yet for {activeCountryCode}. Import a draft package or click &quot;Load Draft Preview ({activeCountryCode})&quot; above.
              </p>
            ) : (
              <>
                <div className="text-[11px] font-mono text-[#57534E]">
                  Source: <strong>{draftPreviewSource || 'supabase'}</strong> · Loaded:{' '}
                  <strong>{draftPreviewLoadedAt ? new Date(draftPreviewLoadedAt).toLocaleTimeString() : 'just now'}</strong> · All items remain{' '}
                  <strong className="text-[#B45309]">STUDIO_DRAFT (NOT PUBLIC)</strong>.
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {draftPreviewRecs.slice(0, 9).map((rec) => {
                    const langCount = rec.translations ? Object.keys(rec.translations).length : 1;
                    return (
                      <div
                        key={rec.id}
                        data-testid={`draft-preview-card-${rec.id}`}
                        className="p-3.5 rounded-2xl bg-white border border-[#E5E3DB] flex flex-col justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-bold text-[#8A1F1F]">
                              {rec.id}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#FFF8E1] border border-[#FFE082] text-[#B45309] font-mono text-[9px] font-bold uppercase">
                              DRAFT · NOT PUBLIC
                            </span>
                          </div>
                          <h5 className="font-serif font-bold text-sm text-[#1E2E20] mt-1 line-clamp-1">
                            {rec.title}
                          </h5>
                          <p className="text-xs text-[#57534E] mt-1 line-clamp-2">
                            {rec.shortDescription}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-[#E5E3DB]/70 flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono text-[#8C8A7D]">
                          <span>{rec.category} · {rec.serviceAreaId || activeCountryCode}</span>
                          <span>
                            {langCount} langs · Orbit ({rec.coordinateX ?? 0}, {rec.coordinateY ?? 0})
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {draftPreviewRecs.length > 9 && (
                  <p className="text-[11px] font-mono text-[#8C8A7D]">
                    Showing 9 of {draftPreviewRecs.length} loaded {activeCountryCode} draft recommendations. Use &quot;Open in Studio Recommendations&quot; to inspect all {draftPreviewRecs.length} items.
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: SEPARATE COUNTRY STUDIO TEAM PROVISIONING */}
      {subTab === 'team-provisioning' && (
        <div className="space-y-5" data-testid="team-provisioning-panel">
          <div className="p-3.5 rounded-2xl bg-[#FAF9F5] border border-[#C5A059]/60 text-xs text-[#1E2E20] flex items-start gap-2.5">
            <Lock size={15} className="text-[#8A1F1F] shrink-0 mt-0.5" />
            <div>
              <strong className="font-mono uppercase text-[11px]">
                Strict Security Separation · IDEMO-country-team-v1
              </strong>
              <p className="text-[#57534E] mt-0.5">
                Individual Supabase Auth invitations only (zero embedded passwords or shared mailboxes). Only the 5 country-scoped roles (editorial_lead, curator, partner_manager, translator, release_manager) are permitted; <code className="font-mono">can_publish_public</code> is disabled by default.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-serif font-bold text-base text-[#1E2E20]">
                6. Country Studio Team Provisioning ({activeCountryCode})
              </h3>
              <p className="text-xs text-[#8C8A7D]">
                Upload or paste a separate <code className="font-mono">IDEMO-country-team-v1</code> JSON configuration.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={teamFileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                data-testid="team-json-file-input"
                onChange={(e) =>
                  handleReadJsonFile(
                    e.target.files?.[0],
                    (text, name) => {
                      setTeamJsonText(text);
                      setTeamFileName(name);
                      setTeamParseError(null);
                      setTeamApplyReceipt(null);
                      setSuperAdminTeamConfirmed(false);
                    },
                    (msg) => setTeamParseError(msg)
                  )
                }
              />
              <button
                type="button"
                onClick={() => teamFileInputRef.current?.click()}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FAF9F5] border border-[#E5E3DB] hover:border-[#23251E] text-[#1E2E20] font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Upload size={14} className="text-[#C5A059]" />
                <span>Upload Team JSON</span>
              </button>
            </div>
          </div>

          {teamFileName && (
            <div className="text-[11px] font-mono text-[#57534E] bg-[#FAF9F5] px-3 py-2 rounded-xl border border-[#E5E3DB]">
              Loaded team config: <strong className="text-[#1E2E20]">{teamFileName}</strong>
            </div>
          )}

          <textarea
            data-testid="team-json-textarea"
            value={teamJsonText}
            onChange={(e) => {
              setTeamJsonText(e.target.value);
              setTeamParseError(null);
              setSuperAdminTeamConfirmed(false);
            }}
            rows={6}
            placeholder={`{\n  "format": "IDEMO-country-team-v1",\n  "countryCode": "${activeCountryCode}",\n  "credentialSetupPolicy": "individual_supabase_auth_invite_required",\n  "defaultPublicationAuthority": false,\n  "members": [ ... ]\n}`}
            className="w-full p-3.5 rounded-2xl bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] focus:bg-white font-mono text-xs text-[#1E2E20] outline-none resize-y"
          />

          {teamParseError && (
            <div className="p-3.5 rounded-2xl bg-[#FFEBEE] border border-[#FFCDD2] text-xs font-mono text-[#C62828]">
              {teamParseError}
            </div>
          )}

          <button
            type="button"
            data-testid="preview-team-btn"
            disabled={isPreviewingTeam || !teamJsonText.trim()}
            onClick={() => void handleValidateAndPreviewTeam()}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#23251E] hover:bg-[#32352B] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
          >
            <Eye size={14} className="text-[#C5A059]" />
            <span>
              {isPreviewingTeam
                ? 'Validating Team Config...'
                : 'Validate & Preview Team Provisioning'}
            </span>
          </button>

          {teamActionFeedback && (
            <div
              data-testid="team-action-feedback"
              className={`p-3.5 rounded-2xl border font-mono text-xs ${
                teamActionFeedback.type === 'success'
                  ? 'bg-[#E8F5E9] border-[#A5D6A7] text-[#1B5E20]'
                  : 'bg-[#FFEBEE] border-[#FFCDD2] text-[#C62828]'
              }`}
            >
              {teamActionFeedback.text}
            </div>
          )}

          {(localTeamValidation || serverTeamPreview) && (
            <div
              data-testid="team-preview-panel"
              className={`p-5 rounded-2xl border space-y-4 ${
                isTeamPreviewFresh
                  ? 'bg-[#FAF9F5] border-[#2E7D32]/40'
                  : 'bg-[#FFF8E1]/60 border-[#FFE082]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-serif font-bold text-base text-[#1E2E20]">
                  Country Studio Team Validation &amp; Preview ({activeCountryCode})
                </h4>
                <span
                  data-testid="team-preview-status-badge"
                  className={`px-3 py-1 rounded-lg font-mono text-[10px] font-bold uppercase border ${
                    isTeamPreviewFresh
                      ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9]'
                      : 'bg-[#FFEBEE] text-[#C62828] border-[#FFCDD2]'
                  }`}
                >
                  {isTeamPreviewFresh
                    ? 'TEAM CONFIG VALID · READY FOR SUPER ADMIN'
                    : `BLOCKED (${combinedTeamBlockingErrors.length} ERRORS)`}
                </span>
              </div>

              {combinedTeamBlockingErrors.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[#FFEBEE] border border-[#FFCDD2] space-y-1 text-xs font-mono text-[#B71C1C]">
                  {combinedTeamBlockingErrors.map((err, idx) => (
                    <div key={`${err.code}-${idx}`}>
                      {err.email ? `[${err.email}] ` : ''}
                      <strong>{err.code}</strong>: {err.message}
                    </div>
                  ))}
                </div>
              )}

              {Array.isArray(serverTeamPreview?.items) && serverTeamPreview.items.length > 0 && (
                <div className="overflow-x-auto rounded-xl border border-[#E5E3DB] bg-white">
                  <table className="w-full text-left border-collapse text-xs font-mono">
                    <thead>
                      <tr className="bg-[#FAF9F5] border-b border-[#E5E3DB] text-[10px] uppercase text-[#8C8A7D]">
                        <th className="px-3 py-2">Member Email</th>
                        <th className="px-3 py-2">Country Role</th>
                        <th className="px-3 py-2">Publish Authority</th>
                        <th className="px-3 py-2">Auth / Invite Status</th>
                        <th className="px-3 py-2 text-right">Access Control</th>
                      </tr>
                    </thead>
                    <tbody>
                      {serverTeamPreview.items.map((m) => {
                        const uid = m.auth_user_id || '';
                        const appliedMatch = teamApplyReceipt?.provisioned_roles?.find(
                          (am) => uid && am.auth_user_id === uid
                        );
                        const isRevoked = Boolean(uid && revokedUserIds[uid]);
                        const isProvisioned = Boolean(teamApplyReceipt?.applied && (appliedMatch || uid) && !isRevoked);
                        const isReady = m.status === 'ready_to_grant' || m.status === 'update_grant';

                        return (
                          <tr
                            key={m.email}
                            data-testid={`team-member-row-${m.assigned_role}`}
                            className="border-b border-[#E5E3DB]/60 last:border-b-0"
                          >
                            <td className="px-3 py-2.5 text-[#1E2E20] font-bold">{m.email}</td>
                            <td className="px-3 py-2.5">
                              <span className="px-2 py-0.5 rounded bg-[#FAF9F5] border border-[#E5E3DB] text-[#1E2E20]">
                                {m.assigned_role}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-[#8A1F1F] font-bold">
                              {m.can_publish_public ? 'ENABLED' : 'FALSE (DEFAULT)'}
                            </td>
                            <td className="px-3 py-2.5">
                              {isRevoked ? (
                                <span className="px-2 py-0.5 rounded bg-[#FFEBEE] text-[#C62828] font-bold">
                                  REVOKED
                                </span>
                              ) : isProvisioned ? (
                                <span className="px-2 py-0.5 rounded bg-[#E8F5E9] text-[#2E7D32] font-bold">
                                  PROVISIONED ({activeCountryCode})
                                </span>
                              ) : isReady ? (
                                <span className="px-2 py-0.5 rounded bg-[#E8F5E9] text-[#2E7D32]">
                                  AUTH READY ({m.status})
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded bg-[#FFF8E1] text-[#B45309]">
                                  INVITE REQUIRED
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              {isProvisioned && isSuperAdmin && uid && (
                                <button
                                  type="button"
                                  data-testid={`revoke-member-btn-${m.assigned_role}`}
                                  disabled={revokingUserId === uid}
                                  onClick={() => void handleRevokeMember(uid, m.email)}
                                  className="min-h-[36px] px-3 py-1 rounded-lg border border-[#FFCDD2] bg-white hover:bg-[#FFEBEE] text-[#C62828] font-mono text-[10px] font-bold uppercase inline-flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
                                >
                                  <Ban size={12} />
                                  <span>{revokingUserId === uid ? 'Revoking...' : 'Revoke'}</span>
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {isSuperAdmin && (
                <div className="pt-3 border-t border-[#E5E3DB] space-y-3">
                  <label className="flex items-start gap-2.5 text-xs text-[#1E2E20] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      data-testid="confirm-team-apply-checkbox"
                      disabled={!isTeamPreviewFresh || isApplyingTeam}
                      checked={superAdminTeamConfirmed}
                      onChange={(e) => setSuperAdminTeamConfirmed(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-[#23251E] cursor-pointer"
                    />
                    <span>
                      I confirm as <strong>Super Admin</strong> to assign these country-scoped Studio roles for <strong>{activeCountryCode}</strong> with publication authority disabled by default (no real external emails dispatched in isolated mode).
                    </span>
                  </label>

                  <button
                    type="button"
                    data-testid="confirm-team-apply-btn"
                    disabled={
                      !isTeamPreviewFresh ||
                      !superAdminTeamConfirmed ||
                      isApplyingTeam ||
                      !backendCaps.teamProvisioningRpcReady
                    }
                    onClick={() => void handleConfirmAndApplyTeam()}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#23251E] hover:bg-[#32352B] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ShieldCheck size={15} className="text-[#C5A059]" />
                    <span>
                      {isApplyingTeam
                        ? 'Provisioning Team...'
                        : !backendCaps.teamProvisioningRpcReady
                          ? 'Provisioning Disabled (Backend Pending)'
                          : `Confirm & Provision ${activeCountryCode} Team (Super Admin)`}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
