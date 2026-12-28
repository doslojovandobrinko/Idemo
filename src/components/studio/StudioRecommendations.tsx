import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Compass,
  Search,
  Edit,
  Eye,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Plus,
  ShieldCheck,
  AlertTriangle,
  X,
  Upload,
  MapPin,
  ChevronLeft,
  FileSpreadsheet,
  Download,
  FileJson,
  Pencil,
  Image as ImageIcon,
} from 'lucide-react';
import PremiumBadge from '../PremiumBadge';
import { Recommendation, Category } from '../../types';
import { INITIAL_RECOMMENDATIONS } from '../../constants';
import { draftExpansionPool } from '../../data/recommendations/serbia/draft_expansion';
import { RecommendationEditorModal } from './RecommendationEditorModal';
import { CandidateDiscoveryModal } from './CandidateDiscoveryModal';
import { DayPlanComposerModal } from './DayPlanComposerModal';
import { calculateRecommendationCompleteness } from './utils/scoring';
import {
  getLocalStudioDrafts,
  saveLocalStudioDraft,
  removeLocalStudioDraft,
  sanitizeStudioDraft,
  STUDIO_DRAFT_SCHEMA_VERSION,
  STORAGE_KEY_DRAFT_SCHEMA_VERSION,
} from '../../lib/recommendationWorkflowService';
import { safeStorage } from '../../lib/safeStorage';
import { isPublishedRecommendation } from '../../lib/idemo007v2/dayPlanComposer';
import { CountryIsoCode, COUNTRY_BY_CODE, findCountryConfigStrict } from '../../config/countries';
import { isRecordForCountry } from '../../lib/destinationIsolation';
import {
  StudioCountryScopeResult,
  countryCodeToId,
} from '../../lib/studioCountryScopeService';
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
  CountryPersistedReadinessSummary,
  DEFAULT_UNDEPLOYED_2A3_CAPABILITIES,
  Studio2a3BackendCapabilities,
  buildJsonDraftTemplate,
  buildSpreadsheetCsvTemplate,
  getCountryReadinessSummaryViaSupabase,
  getRecommendationAttentionFlag,
  getStudioCardPreviewMedia,
  parseCsvToCountryDraftV1,
  probeStudio2a3BackendAvailability,
  translateValidationIssueToPlainEnglish,
  triggerBrowserTextDownload,
} from '../../lib/countryOnboardingSelfService';
import { StudioTab } from './types';
import { STUDIO_NEUTRAL_MEDIA } from '../../lib/studioCountryMedia';
import { StudioBulkMediaImportDrawer } from './StudioBulkMediaImportDrawer';
import type { StudioDraftCatalogState } from './StudioLayout';
import { resolveMediaDisplayUrl } from '../../utils/assetHelper';

interface StudioRecommendationsProps {
  activeCountryCode?: CountryIsoCode;
  countryScope?: StudioCountryScopeResult;
  isSuperAdmin?: boolean;
  canApproveMedia?: boolean;
  canManageCountryDrafts?: boolean;
  customRecommendations?: Recommendation[];
  draftCatalogState?: StudioDraftCatalogState;
  onRetryDraftCatalogLoad?: () => void;
  editorialStatuses?: Record<string, 'CANDIDATE' | 'NEEDS RESEARCH' | 'APPROVED' | 'MERGE CANDIDATE' | 'RETIRED'>;
  onUpdateEditorialStatuses?: (statuses: Record<string, 'CANDIDATE' | 'NEEDS RESEARCH' | 'APPROVED' | 'MERGE CANDIDATE' | 'RETIRED'>) => void;
  onAddCustomRecommendation?: (rec: Recommendation) => void;
  targetRecId?: string;
  onPreviewInTravelerApp?: (recId: string) => void;
  onNavigateTab?: (tab: StudioTab, itemId?: string) => void;
  onDraftCatalogLoaded?: (countryCode: CountryIsoCode, recs: Recommendation[]) => void;
  onRefreshCountryScope?: () => Promise<void> | void;
}

export function StudioRecommendations({
  activeCountryCode = 'RS',
  countryScope,
  isSuperAdmin = false,
  canApproveMedia = false,
  canManageCountryDrafts = false,
  customRecommendations = [],
  draftCatalogState,
  onRetryDraftCatalogLoad,
  editorialStatuses = {},
  onUpdateEditorialStatuses,
  onAddCustomRecommendation,
  targetRecId,
  onPreviewInTravelerApp,
  onNavigateTab,
  onDraftCatalogLoaded,
  onRefreshCountryScope,
}: StudioRecommendationsProps) {
  const activeCountryId = countryCodeToId(activeCountryCode);
  const activeCountryAccess = countryScope?.allowedCountries.find(
    (c) => c.countryCode === activeCountryCode
  );
  const effectiveIsCreator =
    countryScope?.source === 'supabase' && countryScope.isCreator === true;
  const effectiveCanApproveMedia = Boolean(
    canApproveMedia || activeCountryAccess?.canApproveMedia === true
  );
  const effectiveCanManageDrafts = Boolean(
    canManageCountryDrafts ||
      activeCountryAccess?.canManageCountryDrafts === true ||
      isSuperAdmin ||
      effectiveCanApproveMedia
  );
  const activeCountryMeta =
    findCountryConfigStrict(activeCountryCode) || COUNTRY_BY_CODE[activeCountryCode];
  const activeCountryName =
    activeCountryAccess?.nameEn ||
    activeCountryMeta?.nativeName ||
    activeCountryMeta?.name?.en ||
    activeCountryCode;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [quickFilter, setQuickFilter] = useState<'ALL' | 'DRAFTS' | 'NEEDS_ATTENTION' | 'PUBLISHED' | 'RETIRED'>('ALL');
  const [selectedRecId, setSelectedRecId] = useState<string | null>(null);
  const [isInspectorOpen, setIsInspectorOpen] = useState(false);
  const [toastNotification, setToastNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Inline Import Panel State (reuses verified countryDraftImporter.ts)
  const [isImportPanelOpen, setIsImportPanelOpen] = useState(false);
  const [importMode, setImportMode] = useState<CountryDraftImportMode>('full_30');
  const [importJsonText, setImportJsonText] = useState('');
  const [importFileName, setImportFileName] = useState('');
  const [importPreviewSummary, setImportPreviewSummary] = useState<any | null>(null);
  const [importBlockingErrors, setImportBlockingErrors] = useState<
    Array<{ headline: string; fixInstruction: string; itemKey?: string; rawCode: string }>
  >([]);
  const [importPreviewValid, setImportPreviewValid] = useState(false);
  const [confirmSuperAdminImport, setConfirmSuperAdminImport] = useState(false);
  const [isImportBusy, setIsImportBusy] = useState(false);
  const importFileInputRef = useRef<HTMLInputElement | null>(null);
  const [backendCaps, setBackendCaps] = useState<Studio2a3BackendCapabilities>(
    DEFAULT_UNDEPLOYED_2A3_CAPABILITIES
  );
  const [isBulkMediaOpen, setIsBulkMediaOpen] = useState(false);
  const [countryMediaReadiness, setCountryMediaReadiness] =
    useState<CountryPersistedReadinessSummary | null>(null);
  const [approvingHumanLabel, setApprovingHumanLabel] = useState<string>('Super Admin');

  const refreshCountryMediaReadiness = async (countryCode: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const summary = await getCountryReadinessSummaryViaSupabase(supabase as any, countryCode);
    if (summary) {
      setCountryMediaReadiness(summary);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    void probeStudio2a3BackendAvailability(supabase).then((caps) => {
      if (!cancelled) setBackendCaps(caps);
    });
    if (supabase?.auth?.getSession) {
      void supabase.auth.getSession().then(({ data }) => {
        const email = data?.session?.user?.email;
        if (!cancelled && email) setApprovingHumanLabel(email);
      });
    }
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setCountryMediaReadiness(null);
    const supabase = getSupabaseClient();
    if (supabase) {
      void getCountryReadinessSummaryViaSupabase(supabase as any, activeCountryCode).then((summary) => {
        if (!cancelled) setCountryMediaReadiness(summary);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [activeCountryCode]);

  useEffect(() => {
    if (toastNotification) {
      const timer = setTimeout(() => setToastNotification(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [toastNotification]);

  useEffect(() => {
    if (targetRecId) {
      setSelectedRecId(targetRecId);
      setIsInspectorOpen(true);
      setSelectedCategory('ALL');
      setQuickFilter('ALL');
    }
  }, [targetRecId]);

  // Reset inline import panel when switching country
  useEffect(() => {
    setIsImportPanelOpen(false);
    setIsBulkMediaOpen(false);
    setImportJsonText('');
    setImportFileName('');
    setImportPreviewSummary(null);
    setImportBlockingErrors([]);
    setImportPreviewValid(false);
    setConfirmSuperAdminImport(false);
  }, [activeCountryCode]);

  // Editor / Discovery / Day-Plan Modals (preserved 100%)
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isDiscoveryOpen, setIsDiscoveryOpen] = useState(false);
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [editingRec, setEditingRec] = useState<Recommendation | null>(null);
  const [localCustomRecs, setLocalCustomRecs] = useState<Recommendation[]>([]);

  useEffect(() => {
    try {
      const drafts = getLocalStudioDrafts();
      if (drafts && drafts.length > 0) {
        let dirty = false;
        const parsedRecs: Recommendation[] = drafts.map((d: any) => {
          const sanitized = sanitizeStudioDraft(d);
          if (sanitized !== d) dirty = true;
          const item = sanitized;
          return {
            ...item,
            id: item.id || `rec-draft-${Date.now()}`,
            dbId: item.dbId,
            title: item.title || 'Untitled Draft Proposal',
            category: (item.category as Category) || Category.GASTRONOMY,
            location: item.location || 'Serbia',
            shortDescription: item.shortDescription || item.short_description || item.description || '',
            longDescription: item.longDescription || item.long_description || '',
            image: item.image || item.imageUrl || '',
            duration: item.duration !== undefined ? item.duration : '1-2 hours',
            travelTime: typeof item.travelTime === 'string' ? item.travelTime : (typeof item.travel_time === 'string' ? item.travel_time : ''),
            travelTimeMinutes: typeof item.travelTimeMinutes === 'number' ? item.travelTimeMinutes : (typeof item.travel_time_minutes === 'number' ? item.travel_time_minutes : undefined),
            estimatedCost: item.estimatedCost || '$$',
            preferredTransport: item.preferredTransport || 'Taxi / Walk',
            coordinates:
              item.coordinates && typeof item.coordinates.lat === 'number' && typeof item.coordinates.lng === 'number'
                ? item.coordinates
                : typeof item.latitude === 'number' && typeof item.longitude === 'number'
                  ? { lat: item.latitude, lng: item.longitude }
                  : typeof item.lat === 'number' && typeof item.lng === 'number'
                    ? { lat: item.lat, lng: item.lng }
                    : undefined,
            publicationStatus: item.publicationStatus || 'RESEARCH_CANDIDATE',
            serviceAreaId: item.serviceAreaId || 'sa-serbia-belgrade',
          };
        });

        if (dirty) {
          try {
            parsedRecs.forEach((r) => saveLocalStudioDraft(r));
          } catch {
            // ignore
          }
        }
        try {
          safeStorage.setItem(STORAGE_KEY_DRAFT_SCHEMA_VERSION, String(STUDIO_DRAFT_SCHEMA_VERSION));
        } catch {
          // ignore
        }
        setLocalCustomRecs(parsedRecs);
      }
    } catch {
      // ignore
    }
  }, []);

  // Strictly country-isolated recommendations.
  // Authoritative Supabase rows (`customRecommendations`) always preserve human-approved
  // hero/gallery media even if an older localStorage draft exists for the same ID (Principle 36 & 40).
  const allRecs = useMemo(() => {
    const supabaseById = new Map<string, Recommendation>();
    customRecommendations.forEach((r) => {
      if (r && r.id) supabaseById.set(r.id, r);
    });

    const reconciledLocalDrafts = localCustomRecs.map((localRec) => {
      const liveRec = localRec?.id ? supabaseById.get(localRec.id) : undefined;
      if (!liveRec) return localRec;
      const liveHasApprovedMedia = Boolean(
        liveRec.mediaApproval?.status === 'approved' ||
          String(liveRec.mediaReviewStatus || '').toUpperCase() === 'HUMAN_APPROVED'
      );
      const localHasApprovedMedia = Boolean(
        localRec.mediaApproval?.status === 'approved' ||
          String(localRec.mediaReviewStatus || '').toUpperCase() === 'HUMAN_APPROVED'
      );
      if (liveHasApprovedMedia && !localHasApprovedMedia) {
        return {
          ...localRec,
          image: liveRec.image || localRec.image,
          mediaApproval: liveRec.mediaApproval,
          mediaGallery: liveRec.mediaGallery ?? localRec.mediaGallery,
          mediaReviewStatus: liveRec.mediaReviewStatus ?? localRec.mediaReviewStatus,
          mandatoryRoots: liveRec.mandatoryRoots ?? localRec.mandatoryRoots,
        };
      }
      return localRec;
    });

    const combined =
      activeCountryCode === 'RS'
        ? [...reconciledLocalDrafts, ...customRecommendations, ...INITIAL_RECOMMENDATIONS, ...draftExpansionPool]
        : [...reconciledLocalDrafts, ...customRecommendations];

    const map = new Map<string, Recommendation>();
    combined.forEach((r) => {
      if (!r || !r.id || map.has(r.id)) return;
      const belongs = isRecordForCountry(activeCountryId, r as any, {
        isKnownCanonicalSerbiaRecord:
          activeCountryCode === 'RS' && INITIAL_RECOMMENDATIONS.some((i) => i.id === r.id),
        idCandidates: [r.id, r.serviceAreaId],
        textCandidates: [r.location, r.title],
      });
      if (belongs) map.set(r.id, r);
    });
    return Array.from(map.values());
  }, [customRecommendations, localCustomRecs, activeCountryCode, activeCountryId]);

  const getEditorialStatus = (r: Recommendation) =>
    editorialStatuses[r.id] ||
    (INITIAL_RECOMMENDATIONS.some(
      (i) => i.id === r.id && (i.publicationStatus === 'CANONICAL' || i.publicationStatus === 'PUBLISHED')
    )
      ? 'APPROVED'
      : 'CANDIDATE');

  const isRecPublished = (r: Recommendation) =>
    (r as any).isPublished !== false && isPublishedRecommendation(r);

  const nonRetiredRecs = useMemo(
    () =>
      allRecs.filter(
        (r) => getEditorialStatus(r) !== 'RETIRED' && r.publicationStatus !== 'RETIRED'
      ),
    [allRecs, editorialStatuses]
  );

  const draftsCount = useMemo(
    () => nonRetiredRecs.filter((r) => !isRecPublished(r)).length,
    [nonRetiredRecs]
  );

  const publishedCount = useMemo(
    () => nonRetiredRecs.filter((r) => isRecPublished(r)).length,
    [nonRetiredRecs]
  );

  const needsAttentionCount = useMemo(
    () => nonRetiredRecs.filter((r) => Boolean(getRecommendationAttentionFlag(r))).length,
    [nonRetiredRecs]
  );

  const retiredCount = useMemo(
    () =>
      allRecs.filter(
        (r) => getEditorialStatus(r) === 'RETIRED' || r.publicationStatus === 'RETIRED'
      ).length,
    [allRecs, editorialStatuses]
  );

  const filteredRecs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allRecs.filter((r) => {
      const status = getEditorialStatus(r);
      const isRetired = status === 'RETIRED' || r.publicationStatus === 'RETIRED';
      if (quickFilter === 'RETIRED') {
        if (!isRetired) return false;
      } else if (isRetired) {
        return false;
      }

      if (quickFilter === 'DRAFTS' && isRecPublished(r)) return false;
      if (quickFilter === 'PUBLISHED' && !isRecPublished(r)) return false;
      if (quickFilter === 'NEEDS_ATTENTION' && !getRecommendationAttentionFlag(r)) return false;

      if (selectedCategory !== 'ALL' && r.category !== selectedCategory) return false;

      if (q) {
        const match =
          String(r.title || '').toLowerCase().includes(q) ||
          String(r.location || '').toLowerCase().includes(q) ||
          String(r.id || '').toLowerCase().includes(q) ||
          String(r.shortDescription || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [allRecs, searchQuery, selectedCategory, quickFilter, editorialStatuses]);

  const activeRec = useMemo(
    () => allRecs.find((r) => r.id === selectedRecId) || null,
    [allRecs, selectedRecId]
  );

  // Resolve private Supabase Storage signed URLs for Creator/Admin-approved draft hero & gallery photographs
  const [resolvedPrivateCardUrls, setResolvedPrivateCardUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    const pathsToResolve = new Set<string>();
    const enqueuePrivateRef = (rawRef?: string | null) => {
      const ref = String(rawRef || '').trim();
      if (!ref) return;
      const isPrivateRef =
        ref.startsWith('recommendation-media/') ||
        ref.startsWith('/recommendation-media/') ||
        ref.startsWith('recommendations/') ||
        ref.startsWith('/recommendations/');
      if (isPrivateRef && !resolvedPrivateCardUrls[ref]) {
        pathsToResolve.add(ref);
      }
    };

    filteredRecs.forEach((rec) => {
      const preview = getStudioCardPreviewMedia(rec as any, activeCountryCode);
      if (preview.privateStoragePath) {
        enqueuePrivateRef(preview.privateStoragePath);
      }
    });
    if (activeRec) {
      const activePreview = getStudioCardPreviewMedia(activeRec as any, activeCountryCode);
      if (activePreview.privateStoragePath) {
        enqueuePrivateRef(activePreview.privateStoragePath);
      }
      if (Array.isArray(activeRec.mediaGallery)) {
        activeRec.mediaGallery.forEach((g) => {
          enqueuePrivateRef(g.publicCdnUrl || g.storageRef);
        });
      }
    }
    if (pathsToResolve.size === 0) return;

    const batch = Array.from(pathsToResolve);
    Promise.allSettled(
      batch.map(async (storagePath) => {
        const signedUrl = await resolveMediaDisplayUrl(storagePath, 3600);
        return { storagePath, signedUrl };
      })
    ).then((results) => {
      if (cancelled) return;
      const updates: Record<string, string> = {};
      results.forEach((res) => {
        if (res.status === 'fulfilled' && res.value.signedUrl) {
          updates[res.value.storagePath] = res.value.signedUrl;
        }
      });
      if (Object.keys(updates).length > 0) {
        setResolvedPrivateCardUrls((prev) => ({ ...prev, ...updates }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [filteredRecs, activeRec, activeCountryCode, draftCatalogState?.status, resolvedPrivateCardUrls]);

  const configuredServiceAreas = useMemo(() => {
    const raw = Array.isArray(activeCountryAccess?.config?.serviceAreas)
      ? activeCountryAccess.config.serviceAreas
      : [];
    return raw.map((sa: any) => ({
      code: String(sa.code || sa.id || ''),
      name_en: String(sa.name_en || sa.nameEn || sa.code || ''),
      name_sr: String(sa.name_sr || sa.name_en || sa.code || ''),
    })).filter((sa: any) => Boolean(sa.code));
  }, [activeCountryAccess]);

  const handleStatusChange = (
    recId: string,
    newStatus: 'CANDIDATE' | 'NEEDS RESEARCH' | 'APPROVED' | 'MERGE CANDIDATE' | 'RETIRED'
  ) => {
    if (onUpdateEditorialStatuses) {
      onUpdateEditorialStatuses({ ...editorialStatuses, [recId]: newStatus });
    }
  };

  const handleBadgeChange = (recId: string, badgeTier?: 'silver' | 'gold' | 'platinum') => {
    const target = allRecs.find((r) => r.id === recId);
    if (!target) return;
    const currentSt = getEditorialStatus(target);
    handleSaveFromEditor({ ...target, badge: badgeTier }, currentSt as any);
  };

  const handleCreateNew = () => {
    setEditingRec(null);
    setIsEditorOpen(true);
  };

  const handleEditRec = (rec: Recommendation) => {
    setEditingRec(rec);
    setIsEditorOpen(true);
  };

  const handleSaveFromEditor = (
    savedRec: Recommendation,
    status: 'CANDIDATE' | 'NEEDS RESEARCH' | 'APPROVED' | 'RETIRED'
  ) => {
    if (status === 'RETIRED') {
      handleDeleteFromEditor(savedRec.id);
      return;
    }
    const countryTaggedRec: Recommendation = {
      ...savedRec,
      countryCode: (savedRec.countryCode || activeCountryCode) as any,
    };
    try {
      saveLocalStudioDraft(countryTaggedRec);
    } catch {
      // ignore
    }
    setLocalCustomRecs((prev) => {
      const idx = prev.findIndex((r) => r.id === countryTaggedRec.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = countryTaggedRec;
        return copy;
      }
      return [countryTaggedRec, ...prev];
    });
    onAddCustomRecommendation?.(countryTaggedRec);
    if (onUpdateEditorialStatuses) {
      onUpdateEditorialStatuses({ ...editorialStatuses, [countryTaggedRec.id]: status });
    }
    setSelectedRecId(countryTaggedRec.id);
    setToastNotification({
      message: `Saved “${countryTaggedRec.title}” as draft.`,
      type: 'success',
    });
  };

  const handleDeleteFromEditor = (draftId: string) => {
    try {
      removeLocalStudioDraft(draftId);
    } catch {
      // ignore
    }
    if (onUpdateEditorialStatuses) {
      onUpdateEditorialStatuses({ ...editorialStatuses, [draftId]: 'RETIRED' });
    }
    setLocalCustomRecs((prev) => prev.filter((r) => r.id !== draftId && r.dbId !== draftId));
    if (selectedRecId === draftId) {
      setSelectedRecId(null);
      setIsInspectorOpen(false);
    }
    setToastNotification({
      message: 'Recommendation moved to Retired.',
      type: 'success',
    });
  };

  // Inline Import Handlers
  const handleSelectImportFile = (file: File | undefined) => {
    if (!file) return;
    setIsImportPanelOpen(true);
    setImportPreviewSummary(null);
    setImportBlockingErrors([]);
    setImportPreviewValid(false);
    setConfirmSuperAdminImport(false);

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      try {
        if (file.name.toLowerCase().endsWith('.csv')) {
          const converted = parseCsvToCountryDraftV1(text, activeCountryCode);
          setImportJsonText(JSON.stringify(converted, null, 2));
        } else {
          setImportJsonText(text);
        }
        setImportFileName(file.name);
      } catch (err: any) {
        setImportBlockingErrors([
          {
            rawCode: 'FILE_PARSE_ERROR',
            headline: 'Could not read that file.',
            fixInstruction:
              err?.message || 'Download the Excel or JSON template above and try uploading again.',
          },
        ]);
      }
    };
    reader.readAsText(file);
  };

  const handleRunImportPreview = async () => {
    setImportBlockingErrors([]);
    setImportPreviewSummary(null);
    setImportPreviewValid(false);
    setConfirmSuperAdminImport(false);

    if (!importJsonText.trim()) {
      setImportBlockingErrors([
        {
          rawCode: 'EMPTY_FILE',
          headline: 'No file selected yet.',
          fixInstruction: 'Click Upload file or paste your JSON list first.',
        },
      ]);
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(importJsonText);
    } catch {
      setImportBlockingErrors([
        {
          rawCode: 'INVALID_JSON',
          headline: 'This file has a formatting syntax error.',
          fixInstruction: 'Check for a missing comma or bracket, or use our downloadable template.',
        },
      ]);
      return;
    }

    const localRes = validateCountryDraftV1Locally(activeCountryCode, parsed, importMode);
    const merged = localRes.blockingErrors.map((e) => translateValidationIssueToPlainEnglish(e));

    const supabase = getSupabaseClient();
    if (!supabase || !backendCaps.draftImportRpcReady) {
      setImportBlockingErrors(merged);
      setImportPreviewValid(localRes.valid);
      setImportPreviewSummary({
        total: localRes.total,
        roots_count: localRes.rootsCount,
        to_create: localRes.total,
        to_update: 0,
      });
      return;
    }

    setIsImportBusy(true);
    try {
      const srv = await previewCountryDraftImportViaSupabase(
        supabase as any,
        activeCountryCode,
        parsed as CountryDraftPayloadV1,
        importMode
      );
      const serverErrs = (srv?.blocking_errors || []).map((e: any) =>
        translateValidationIssueToPlainEnglish(e)
      );
      if (srv?.error && serverErrs.length === 0) {
        serverErrs.push(
          translateValidationIssueToPlainEnglish({ code: srv.error, message: srv.error })
        );
      }
      const seen = new Set(merged.map((m) => `${m.itemKey || ''}:${m.rawCode}`));
      for (const s of serverErrs) {
        const sig = `${s.itemKey || ''}:${s.rawCode}`;
        if (!seen.has(sig)) {
          seen.add(sig);
          merged.push(s);
        }
      }
      setImportBlockingErrors(merged);
      setImportPreviewSummary(
        srv?.summary || {
          total: localRes.total,
          roots_count: localRes.rootsCount,
          to_create: 0,
          to_update: 0,
        }
      );
      setImportPreviewValid(Boolean(localRes.valid && srv?.valid && merged.length === 0));
    } finally {
      setIsImportBusy(false);
    }
  };

  const handleConfirmImportApply = async () => {
    if (
      !isSuperAdmin ||
      !importPreviewValid ||
      !confirmSuperAdminImport ||
      !backendCaps.draftImportRpcReady
    ) {
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setIsImportBusy(true);
    try {
      const parsed = JSON.parse(importJsonText) as CountryDraftPayloadV1;
      const res = await applyCountryDraftImportViaSupabase(
        supabase as any,
        activeCountryCode,
        parsed,
        importMode
      );
      if (!res?.success || !res?.applied) {
        const msg = translateValidationIssueToPlainEnglish({
          code: res?.error || 'IMPORT_FAILED',
          message: res?.error,
        });
        setImportBlockingErrors([msg]);
        return;
      }

      const loaded = await loadRecommendations({ includeDraftsForCountryCode: activeCountryCode });
      if (Array.isArray(loaded?.data)) {
        onDraftCatalogLoaded?.(activeCountryCode, loaded.data);
      }
      await refreshCountryMediaReadiness(activeCountryCode);
      await onRefreshCountryScope?.();

      setToastNotification({
        message: `Imported ${res.created ?? 0} new and updated ${res.updated ?? 0} draft places for ${activeCountryName}.`,
        type: 'success',
      });
      setIsImportPanelOpen(false);
      setImportJsonText('');
      setImportFileName('');
      setImportPreviewSummary(null);
      setConfirmSuperAdminImport(false);
    } finally {
      setIsImportBusy(false);
    }
  };

  return (
    <div
      data-testid="studio-recommendations-workspace"
      className="space-y-6 font-sans text-[#2D3025]"
    >
      {/* Toast Notification */}
      {toastNotification && (
        <div className="p-4 bg-[#2D3025] text-white rounded-2xl shadow-lg flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm font-medium">
            <CheckCircle2 size={18} className="text-[#A8C686] shrink-0" />
            <span>{toastNotification.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastNotification(null)}
            className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Header Row (Matches Render 02) */}
      <div className="space-y-2">
        {onNavigateTab && (
          <button
            type="button"
            onClick={() => onNavigateTab('dashboard')}
            className="inline-flex items-center gap-1 text-sm font-medium text-[#2D3025] hover:text-[#800020] transition-colors cursor-pointer"
          >
            <ChevronLeft size={16} />
            <span>Workspace</span>
          </button>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h1 className="font-serif text-[32px] sm:text-[38px] font-bold text-[#2D3025] tracking-tight leading-none">
            Recommendations
          </h1>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsComposerOpen(true)}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#DFDBD0] hover:border-[#2D3025] text-[#2D3025] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Sparkles size={14} className="text-[#5D6B3C]" />
              <span>Day-Plan</span>
            </button>

            <button
              type="button"
              onClick={() => setIsDiscoveryOpen(true)}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#DFDBD0] hover:border-[#2D3025] text-[#2D3025] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Compass size={14} className="text-[#5D6B3C]" />
              <span>Discover</span>
            </button>

            <button
              type="button"
              data-testid="add-recommendation-btn"
              onClick={handleCreateNew}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#800020] text-[#800020] hover:bg-[#800020] hover:text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus size={16} />
              <span>Add recommendation</span>
            </button>
          </div>
        </div>
      </div>

      {/* Horizontal Import Recommendations Strip (Matches Render 02) */}
      <div
        data-testid="recommendations-import-strip"
        className="bg-white border border-[#DDD8CC] rounded-2xl p-4 sm:px-6 sm:py-4 shadow-[0_1px_2px_rgba(45,48,37,0.03)] space-y-4"
      >
        <div className="flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-3.5">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#800020] text-white flex items-center justify-center shrink-0">
              <Upload size={20} />
            </div>
            <div className="min-w-0">
              <h2 className="font-serif text-[22px] font-bold text-[#1F2119] leading-tight">
                Import recommendations
              </h2>
              <p className="text-xs text-[#55574B] mt-0.5 hidden sm:block">
                Upload a CSV (opens in Excel) or JSON list for {activeCountryName}. All items are checked before saving as drafts.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-2.5 2xl:pt-0 border-t 2xl:border-t-0 border-[#EFECE3] shrink-0">
            <span className="hidden 2xl:inline-block h-8 w-px bg-[#E4E0D6]" aria-hidden="true" />

            <button
              type="button"
              data-testid="recs-download-csv-template-btn"
              onClick={() => {
                const csv = buildSpreadsheetCsvTemplate(
                  activeCountryCode,
                  activeCountryName,
                  configuredServiceAreas
                );
                triggerBrowserTextDownload(
                  `IDEMO_${activeCountryCode}_Recommendations_Template.csv`,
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
              data-testid="recs-download-json-template-btn"
              onClick={() => {
                const tpl = buildJsonDraftTemplate(
                  activeCountryCode,
                  activeCountryName,
                  configuredServiceAreas
                );
                triggerBrowserTextDownload(
                  `IDEMO_${activeCountryCode}_Draft_Template.json`,
                  JSON.stringify(tpl, null, 2)
                );
              }}
              className="text-xs font-medium text-[#5B5D51] hover:text-[#2D3025] inline-flex items-center gap-1 cursor-pointer"
            >
              <Download size={13} />
              <span>JSON template</span>
            </button>

            <input
              ref={importFileInputRef}
              type="file"
              accept=".json,.csv,application/json,text/csv"
              className="hidden"
              data-testid="recs-import-file-input"
              onChange={(e) => handleSelectImportFile(e.target.files?.[0])}
            />
            <button
              type="button"
              data-testid="recs-upload-file-btn"
              onClick={() => {
                setIsBulkMediaOpen(false);
                setIsImportPanelOpen(true);
                importFileInputRef.current?.click();
              }}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-white border border-[#800020] text-[#800020] hover:bg-[#800020] hover:text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Upload file
            </button>

            {(effectiveCanManageDrafts || effectiveCanApproveMedia) && (
              <button
                type="button"
                data-testid="recs-open-bulk-media-btn"
                onClick={() => {
                  setIsImportPanelOpen(false);
                  setIsBulkMediaOpen((prev) => !prev);
                }}
                className={`min-h-[42px] px-4 py-2 rounded-xl border text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  isBulkMediaOpen
                    ? 'bg-[#2D3025] border-[#2D3025] text-white'
                    : 'bg-[#FAF9F5] border-[#D7D3C7] text-[#2D3025] hover:border-[#800020] hover:text-[#800020]'
                }`}
              >
                <ImageIcon size={15} />
                <span>Import Media ZIP</span>
                {countryMediaReadiness?.country_exists && (
                  <span
                    data-testid="recs-photo-readiness-summary"
                    className={`text-xs font-bold tabular-nums px-1.5 py-0.5 rounded-md ${
                      isBulkMediaOpen
                        ? 'bg-white/15 text-white'
                        : 'bg-[#EFECE3] text-[#4A4C40]'
                    }`}
                  >
                    {countryMediaReadiness.approved_distinct_media_count}/
                    {countryMediaReadiness.required_approved_media_count || 30}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Inline Bulk Premium Media Import Drawer (Global Creator or Assigned Country Super Admin) */}
        {(effectiveCanManageDrafts || effectiveCanApproveMedia) && isBulkMediaOpen && (
          <StudioBulkMediaImportDrawer
            activeCountryCode={activeCountryCode}
            activeCountryName={activeCountryName}
            countryRecommendations={allRecs}
            readinessSummary={countryMediaReadiness}
            approvingHumanLabel={approvingHumanLabel}
            isCreator={effectiveIsCreator}
            canApproveMedia={effectiveCanApproveMedia}
            onClose={() => setIsBulkMediaOpen(false)}
            onMediaCommitted={async (committedCount) => {
              await refreshCountryMediaReadiness(activeCountryCode);
              const reloaded = await loadRecommendations({
                includeDraftsForCountryCode: activeCountryCode,
              });
              if (reloaded.data && onDraftCatalogLoaded) {
                onDraftCatalogLoaded(activeCountryCode, reloaded.data);
              }
              setToastNotification({
                message: `Approved and stored photography for ${committedCount} recommendation(s) in ${activeCountryName}.`,
                type: 'success',
              });
            }}
          />
        )}

        {/* Expandable Inline Validation & Preview Panel */}
        {isImportPanelOpen && (
          <div
            data-testid="recs-inline-import-panel"
            className="pt-4 border-t border-[#ECE8DE] space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="text-xs font-semibold text-[#5B5D51]">Import type:</label>
                <select
                  value={importMode}
                  onChange={(e) => {
                    setImportMode(e.target.value as CountryDraftImportMode);
                    setImportPreviewValid(false);
                    setConfirmSuperAdminImport(false);
                  }}
                  className="h-10 px-3 rounded-xl bg-[#FAF9F5] border border-[#D7D3C7] text-xs font-semibold text-[#2D3025] outline-none cursor-pointer"
                >
                  <option value="full_30">Full country package (30 places, 5 signature Roots)</option>
                  <option value="patch_draft">Update selected drafts (1–29 places)</option>
                  <option value="single_test">Single test place (1+ Roots)</option>
                </select>
                {importFileName && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF6EC] text-xs font-semibold text-[#2D3025]">
                    <FileJson size={13} className="text-[#800020]" />
                    {importFileName}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsImportPanelOpen(false)}
                className="text-xs font-semibold text-[#6B6D61] hover:text-[#2D3025] cursor-pointer"
              >
                Close import drawer
              </button>
            </div>

            <textarea
              rows={4}
              value={importJsonText}
              onChange={(e) => {
                setImportJsonText(e.target.value);
                setImportPreviewValid(false);
                setConfirmSuperAdminImport(false);
              }}
              placeholder={`Upload a file above or paste an IDEMO-country-draft-v1 JSON list for ${activeCountryName}...`}
              className="w-full p-3 rounded-xl bg-[#FAF9F5] border border-[#D7D3C7] font-mono text-xs text-[#2D3025] outline-none"
            />

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-testid="recs-preview-import-btn"
                disabled={isImportBusy || !importJsonText.trim()}
                onClick={() => void handleRunImportPreview()}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#2D3025] hover:bg-[#3E4234] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-45"
              >
                <Eye size={14} />
                <span>{isImportBusy ? 'Checking file...' : 'Check file & preview'}</span>
              </button>
            </div>

            {importBlockingErrors.length > 0 && (
              <div className="p-4 rounded-xl bg-[#FBECEC] border border-[#EAC2C2] space-y-2">
                <p className="text-sm font-semibold text-[#7D1821] flex items-center gap-2">
                  <AlertTriangle size={16} />
                  <span>Please fix {importBlockingErrors.length} issue(s) before importing:</span>
                </p>
                <ul className="space-y-2 text-xs text-[#7D1821]">
                  {importBlockingErrors.slice(0, 5).map((err, i) => (
                    <li key={i} className="bg-white/80 rounded-lg p-2.5 border border-[#F0D1D1]">
                      <p className="font-semibold">{err.headline}</p>
                      <p className="text-[#5B5D51] mt-0.5">{err.fixInstruction}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {importPreviewValid && importPreviewSummary && (
              <div className="p-4 rounded-xl bg-[#EEF4E8] border border-[#C9DAB8] space-y-3">
                <p className="text-sm font-semibold text-[#2D451F]">
                  Ready to import {importPreviewSummary.total ?? 0} draft place(s) ({importPreviewSummary.to_create ?? 0} new, {importPreviewSummary.to_update ?? 0} updated).
                </p>
                {effectiveCanManageDrafts ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-[#2D3025] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={confirmSuperAdminImport}
                        onChange={(e) => setConfirmSuperAdminImport(e.target.checked)}
                        className="accent-[#800020] w-4 h-4"
                      />
                      <span>Confirm draft-only import for {activeCountryName} (nothing will be published)</span>
                    </label>
                    <button
                      type="button"
                      data-testid="recs-confirm-import-btn"
                      disabled={
                        !confirmSuperAdminImport ||
                        isImportBusy ||
                        !backendCaps.draftImportRpcReady
                      }
                      title={
                        !backendCaps.draftImportRpcReady
                          ? 'Disabled until Package 2A.3 import database functions are deployed'
                          : undefined
                      }
                      onClick={() => void handleConfirmImportApply()}
                      className="min-h-[42px] px-5 py-2 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-white text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      {backendCaps.draftImportRpcReady
                        ? 'Confirm & import drafts'
                        : 'Import disabled (backend pending)'}
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-[#5B5D51]">
                    Super Admin approval is required to save imported drafts.
                  </p>
                )}
                {backendCaps.checked && !backendCaps.draftImportRpcReady && (
                  <p
                    data-testid="recs-import-backend-pending-note"
                    className="text-xs text-[#4A4C40] bg-[#FAF9F5] border border-[#DDD8CC] rounded-lg px-3 py-2"
                  >
                    Local file validation passed. Saving imported drafts to the database remains disabled until Package 2A.3 database functions are deployed.
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Filter Pills + Search Row (Matches Render 02) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="recs-filter-all"
            onClick={() => setQuickFilter('ALL')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              quickFilter === 'ALL'
                ? 'bg-[#800020] text-white'
                : 'bg-white border border-[#DFDBD0] text-[#2D3025] hover:border-[#800020]'
            }`}
          >
            <span>All</span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs tabular-nums ${
                quickFilter === 'ALL' ? 'bg-white text-[#800020]' : 'bg-[#F2EFE7] text-[#4A4C40]'
              }`}
            >
              {nonRetiredRecs.length}
            </span>
          </button>

          <button
            type="button"
            data-testid="recs-filter-drafts"
            onClick={() => setQuickFilter('DRAFTS')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              quickFilter === 'DRAFTS'
                ? 'bg-[#800020] text-white'
                : 'bg-white border border-[#DFDBD0] text-[#2D3025] hover:border-[#800020]'
            }`}
          >
            <span>Drafts</span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs tabular-nums ${
                quickFilter === 'DRAFTS' ? 'bg-white text-[#800020]' : 'bg-[#F2EFE7] text-[#4A4C40]'
              }`}
            >
              {draftsCount}
            </span>
          </button>

          <button
            type="button"
            data-testid="recs-filter-attention"
            onClick={() => setQuickFilter('NEEDS_ATTENTION')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              quickFilter === 'NEEDS_ATTENTION'
                ? 'bg-[#800020] text-white'
                : 'bg-white border border-[#DFDBD0] text-[#2D3025] hover:border-[#800020]'
            }`}
          >
            <span>Needs attention</span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs tabular-nums ${
                quickFilter === 'NEEDS_ATTENTION'
                  ? 'bg-white text-[#800020]'
                  : 'bg-[#F2EFE7] text-[#4A4C40]'
              }`}
            >
              {needsAttentionCount}
            </span>
          </button>

          {publishedCount > 0 && (
            <button
              type="button"
              onClick={() => setQuickFilter('PUBLISHED')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                quickFilter === 'PUBLISHED'
                  ? 'bg-[#800020] text-white'
                  : 'bg-white border border-[#DFDBD0] text-[#2D3025] hover:border-[#800020]'
              }`}
            >
              <span>Published</span>
              <span
                className={`px-2 py-0.5 rounded-full text-xs tabular-nums ${
                  quickFilter === 'PUBLISHED'
                    ? 'bg-white text-[#800020]'
                    : 'bg-[#EBF2E4] text-[#3B5728]'
                }`}
              >
                {publishedCount}
              </span>
            </button>
          )}

          {retiredCount > 0 && (
            <button
              type="button"
              onClick={() => setQuickFilter('RETIRED')}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                quickFilter === 'RETIRED'
                  ? 'bg-[#5B5D51] text-white'
                  : 'bg-white border border-[#DFDBD0] text-[#6B6D61] hover:text-[#2D3025]'
              }`}
            >
              <span>Retired</span>
              <span className="tabular-nums">{retiredCount}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 w-full lg:w-auto">
          <select
            aria-label="Filter by category"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="h-10 px-3 rounded-xl bg-white border border-[#D7D3C7] focus:border-[#800020] text-xs font-medium text-[#2D3025] outline-none cursor-pointer"
          >
            <option value="ALL">All categories</option>
            {Object.values(Category).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="relative flex-1 sm:w-[240px]">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7B7D6F]" />
            <input
              type="text"
              data-testid="recs-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search recommendations"
              className="w-full h-10 pl-9 pr-4 rounded-xl bg-white border border-[#D7D3C7] focus:border-[#800020] text-sm text-[#2D3025] placeholder:text-[#7B7D6F] outline-none"
            />
          </div>
        </div>
      </div>

      {/* Visual Photographic Card Grid (Matches Render 02) */}
      {filteredRecs.length === 0 ? (
        allRecs.length === 0 && draftCatalogState?.status === 'loading' ? (
          <div
            data-testid="recs-catalog-loading-state"
            className="bg-white border border-[#E4E0D6] rounded-2xl p-10 text-center space-y-3"
          >
            <p className="font-serif text-xl font-bold text-[#2D3025]">
              Loading {activeCountryName} editorial catalogue...
            </p>
            <p className="text-sm text-[#6B6D61] max-w-md mx-auto">
              Verifying authoritative country access and retrieving saved recommendations from Supabase.
            </p>
          </div>
        ) : allRecs.length === 0 && draftCatalogState?.status === 'denied' ? (
          <div
            data-testid="recs-catalog-denied-state"
            className="bg-[#FDF6F6] border border-[#E7C6C6] rounded-2xl p-10 text-center space-y-3"
          >
            <p className="font-serif text-xl font-bold text-[#7D1821]">
              Editorial preview access required for {activeCountryName}
            </p>
            <p className="text-sm text-[#5B5D51] max-w-md mx-auto">
              {draftCatalogState.errorMessage ||
                `Your account does not currently hold active editorial preview authority for ${activeCountryName}.`}
            </p>
          </div>
        ) : allRecs.length === 0 && draftCatalogState?.status === 'error' ? (
          <div
            data-testid="recs-catalog-error-state"
            className="bg-[#FCF8EE] border border-[#E6D5AA] rounded-2xl p-10 text-center space-y-3"
          >
            <p className="font-serif text-xl font-bold text-[#6E4F12]">
              Could not load {activeCountryName} recommendations
            </p>
            <p className="text-sm text-[#5B5D51] max-w-md mx-auto">
              {draftCatalogState.errorMessage ||
                'Supabase editorial retrieval failed. Existing saved recommendations have not been modified.'}
            </p>
            {onRetryDraftCatalogLoad && (
              <button
                type="button"
                data-testid="recs-catalog-retry-btn"
                onClick={onRetryDraftCatalogLoad}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2D3025] hover:bg-[#3E4234] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <span>Retry loading</span>
              </button>
            )}
          </div>
        ) : (
          <div
            data-testid={allRecs.length === 0 ? 'recs-catalog-empty-state' : 'recs-catalog-no-search-match'}
            className="bg-white border border-[#E4E0D6] rounded-2xl p-10 text-center space-y-3"
          >
            <p className="font-serif text-xl font-bold text-[#2D3025]">
              {allRecs.length === 0
                ? `No recommendations for ${activeCountryName} yet`
                : 'No recommendations match your search'}
            </p>
            <p className="text-sm text-[#6B6D61] max-w-md mx-auto">
              {allRecs.length === 0
                ? 'Upload a CSV (opens in Excel) or JSON list using the import bar above, or add your first curated place manually.'
                : 'Try clearing the search box or switching filter tabs above.'}
            </p>
            {allRecs.length === 0 && effectiveCanManageDrafts && (
              <button
                type="button"
                onClick={handleCreateNew}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#800020] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Plus size={16} />
                <span>Add first place</span>
              </button>
            )}
          </div>
        )
      ) : (
        <div
          data-testid="recommendations-visual-card-grid"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5"
        >
          {filteredRecs.map((rec) => {
            const media = getStudioCardPreviewMedia(rec as any, activeCountryCode);
            const resolvedCardImageSrc =
              (media.privateStoragePath && resolvedPrivateCardUrls[media.privateStoragePath]) || media.src;
            const attentionFlag = getRecommendationAttentionFlag(rec, activeCountryCode);
            const published = isRecPublished(rec);
            const isMandatoryRoots =
              (rec as any).metadata?.mandatoryRoots === true ||
              (rec as any).mandatoryRoots === true;
            const approvedGalleryCount = Array.isArray(rec.mediaGallery) ? rec.mediaGallery.length : 0;

            return (
              <article
                key={rec.id}
                data-testid={`rec-visual-card-${rec.id}`}
                onClick={() => {
                  setSelectedRecId(rec.id);
                  setIsInspectorOpen(true);
                }}
                className="group bg-white border border-[#DDD8CC] hover:border-[#800020]/65 rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(45,48,37,0.04)] hover:shadow-md transition-all cursor-pointer flex flex-col"
              >
                {/* Photographic 16:10 Card Visual */}
                <div className="relative aspect-[16/10] bg-[#ECE8DE] overflow-hidden">
                  <img
                    key={`rec-img-${activeCountryCode}-${rec.id}-${media.privateStoragePath && resolvedPrivateCardUrls[media.privateStoragePath] ? 'signed' : 'base'}`}
                    src={resolvedCardImageSrc}
                    alt={rec.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (!img.dataset.fallbackApplied) {
                        img.dataset.fallbackApplied = '1';
                        img.src = STUDIO_NEUTRAL_MEDIA.landscapeCard;
                      }
                    }}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />

                  {/* Top-Right Honest Attention Indicator (Principle 40 / Missing Location) or Approved Indicator */}
                  {attentionFlag ? (
                    <span
                      data-testid={`rec-attention-badge-${rec.id}`}
                      className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#F7DC79] text-[#4A3408] text-xs font-semibold shadow-xs inline-flex items-center gap-1"
                    >
                      <AlertTriangle size={12} className="shrink-0" />
                      <span>{attentionFlag}</span>
                    </span>
                  ) : media.isApprovedMedia && !published ? (
                    <span
                      data-testid={`rec-media-approved-badge-${rec.id}`}
                      className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#2E5228]/90 text-[#FAF9F5] text-[11px] font-semibold shadow-xs inline-flex items-center gap-1 backdrop-blur-xs"
                    >
                      <ShieldCheck size={12} className="shrink-0" />
                      <span>Photo approved{approvedGalleryCount > 0 ? ` · +${approvedGalleryCount}` : ''}</span>
                    </span>
                  ) : approvedGalleryCount > 0 ? (
                    <span
                      data-testid={`rec-gallery-count-badge-${rec.id}`}
                      className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-[#2D3025]/80 text-[#FAF9F5] text-[11px] font-semibold shadow-xs inline-flex items-center gap-1 backdrop-blur-xs"
                    >
                      <ImageIcon size={11} className="shrink-0" />
                      <span>+{approvedGalleryCount}</span>
                    </span>
                  ) : null}

                  {/* Top-Left ROOTS signature marker when applicable */}
                  {isMandatoryRoots && (
                    <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-[#2D3025]/85 text-[#FAF9F5] text-[10px] font-semibold tracking-wider uppercase backdrop-blur-xs">
                      Roots
                    </span>
                  )}
                </div>

                {/* Card Copy & Footer */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-[13px] font-medium text-[#3F4136] min-w-0">
                      <MapPin size={13} className="text-[#800020] shrink-0" />
                      <span className="truncate">{rec.location || activeCountryName}</span>
                    </div>
                    <h3 className="font-serif text-[19px] font-bold text-[#1F2119] leading-snug line-clamp-2 group-hover:text-[#800020] transition-colors">
                      {rec.title}
                    </h3>
                    {rec.shortDescription && (
                      <p className="text-[12.5px] text-[#525447] truncate leading-relaxed">
                        {rec.shortDescription}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-md text-xs font-semibold ${
                          published
                            ? 'bg-[#EBF2E4] text-[#3B5728]'
                            : 'bg-[#EFE6C8] text-[#6B4E14]'
                        }`}
                      >
                        {published ? 'Published' : 'Draft'}
                      </span>
                      {rec.badge && <PremiumBadge type={rec.badge} compact />}
                    </div>

                    <button
                      type="button"
                      aria-label={`Edit ${rec.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedRecId(rec.id);
                        handleEditRec(rec);
                      }}
                      className="min-w-[36px] min-h-[36px] rounded-lg text-[#800020] hover:bg-[#FBECEC] flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Pencil size={15} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Slide-Over Recommendation Inspector Drawer (Preserves 100% of existing Inspector tools) */}
      {isInspectorOpen && activeRec && (() => {
        const activeStatus = getEditorialStatus(activeRec);
        const completeness = calculateRecommendationCompleteness(activeRec, activeStatus);
        const media = getStudioCardPreviewMedia(activeRec as any, activeCountryCode);
        const attention = getRecommendationAttentionFlag(activeRec, activeCountryCode);
        const activeGallery = Array.isArray(activeRec.mediaGallery) ? activeRec.mediaGallery : [];

        return (
          <div className="fixed inset-0 z-50 flex justify-end">
            <div
              className="fixed inset-0 bg-[#2D3025]/40 backdrop-blur-[1px]"
              onClick={() => setIsInspectorOpen(false)}
              aria-hidden="true"
            />
            <aside
              role="dialog"
              aria-modal="true"
              aria-label={`Inspect ${activeRec.title}`}
              data-testid="recommendation-inspector-drawer"
              className="relative z-10 w-[min(94vw,440px)] h-full max-h-dvh bg-[#FAF9F5] border-l border-[#E4E0D6] shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-6 py-4 bg-white border-b border-[#E4E0D6] flex items-center justify-between gap-2 shrink-0">
                <div className="min-w-0">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#800020] block">
                    {activeRec.category} · {activeRec.id}
                  </span>
                  <h3 className="font-serif text-xl font-bold text-[#2D3025] truncate">
                    {activeRec.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsInspectorOpen(false)}
                  aria-label="Close inspector"
                  className="min-w-[40px] min-h-[40px] rounded-xl hover:bg-[#FAF9F5] flex items-center justify-center cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5">
                <div className="relative aspect-[16/10] rounded-2xl overflow-hidden border border-[#E4E0D6]">
                  <img
                    key={`rec-inspector-${activeCountryCode}-${activeRec.id}-${media.privateStoragePath && resolvedPrivateCardUrls[media.privateStoragePath] ? 'signed' : 'base'}`}
                    src={(media.privateStoragePath && resolvedPrivateCardUrls[media.privateStoragePath]) || media.src}
                    alt={activeRec.title}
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
                  {attention ? (
                    <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#F7DC79] text-[#4A3408] text-xs font-semibold inline-flex items-center gap-1">
                      <AlertTriangle size={12} />
                      <span>{attention}</span>
                    </span>
                  ) : media.isApprovedMedia ? (
                    <span
                      data-testid={`rec-inspector-approved-badge-${activeRec.id}`}
                      className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#2E5228]/90 text-[#FAF9F5] text-xs font-semibold inline-flex items-center gap-1 backdrop-blur-xs"
                    >
                      <ShieldCheck size={12} />
                      <span>Photo approved</span>
                    </span>
                  ) : null}
                </div>

                {/* Approved Gallery Photographs Strip (Principle 40 authenticated private preview) */}
                {activeGallery.length > 0 && (
                  <div
                    data-testid={`rec-inspector-gallery-${activeRec.id}`}
                    className="space-y-2"
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#5B5D51]">
                      <span>Approved gallery ({activeGallery.length})</span>
                      <span className="text-[#3B5728] inline-flex items-center gap-1 normal-case font-medium">
                        <ShieldCheck size={11} /> Verified
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {activeGallery.map((gal, idx) => {
                        const rawRef = gal.publicCdnUrl || gal.storageRef;
                        const isDirectHttp =
                          rawRef.startsWith('https://') ||
                          rawRef.startsWith('http://') ||
                          rawRef.startsWith('/');
                        const resolvedGalSrc =
                          resolvedPrivateCardUrls[rawRef] ||
                          (isDirectHttp && !rawRef.startsWith('/recommendation-media/') ? rawRef : STUDIO_NEUTRAL_MEDIA.landscapeCard);
                        return (
                          <div
                            key={`${activeRec.id}-gal-${gal.assetId || gal.sortOrder || idx}`}
                            className="relative aspect-[4/3] rounded-xl overflow-hidden border border-[#E4E0D6] bg-[#ECE8DE]"
                          >
                            <img
                              key={`rec-gal-img-${activeRec.id}-${idx}-${resolvedPrivateCardUrls[rawRef] ? 'signed' : 'base'}`}
                              src={resolvedGalSrc}
                              alt={gal.altTextEn || `${activeRec.title} gallery ${idx + 1}`}
                              loading="lazy"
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
                            <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-[#2D3025]/75 text-white text-[9px] font-semibold">
                              #{gal.sortOrder || idx + 1}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleEditRec(activeRec)}
                    className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Edit size={15} />
                    <span>Open full editor</span>
                  </button>
                  {onPreviewInTravelerApp && (
                    <button
                      type="button"
                      onClick={() => onPreviewInTravelerApp(activeRec.id)}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-[#2D3025]/40 hover:border-[#800020] text-[#2D3025] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Eye size={15} />
                      <span>Preview</span>
                    </button>
                  )}
                </div>

                {/* Completeness Score Card */}
                <div className="p-4 bg-white border border-[#E4E0D6] rounded-2xl space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-[#5B5D51] uppercase tracking-wider">Completeness</span>
                    <span className="text-[#2D3025] tabular-nums">
                      {completeness.scorePercentage}% complete
                    </span>
                  </div>
                  <div className="w-full bg-[#ECE8DE] h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        completeness.scorePercentage >= 90
                          ? 'bg-[#5D6B3C]'
                          : completeness.scorePercentage >= 70
                            ? 'bg-[#C48B22]'
                            : 'bg-[#800020]'
                      }`}
                      style={{ width: `${completeness.scorePercentage}%` }}
                    />
                  </div>
                  {completeness.missingItems.length > 0 && (
                    <ul className="text-xs text-[#7D1821] space-y-1 list-disc list-inside">
                      {completeness.missingItems.slice(0, 4).map((m, idx) => (
                        <li key={idx}>{m}</li>
                      ))}
                    </ul>
                  )}
                  <div className="pt-2 border-t border-[#ECE8DE] flex items-center justify-between text-xs">
                    <span className="text-[#6B6D61]">Release eligibility</span>
                    <span
                      className={`px-2 py-0.5 rounded-md font-semibold ${
                        completeness.isPublicationEligible
                          ? 'bg-[#EBF2E4] text-[#3B5728]'
                          : 'bg-[#FAF0D7] text-[#8C5E14]'
                      }`}
                    >
                      {completeness.isPublicationEligible ? 'Release ready' : 'Needs completion'}
                    </span>
                  </div>
                </div>

                {/* Distinction Badge */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5B5D51]">
                    Curator distinction badge
                  </label>
                  <div className="grid grid-cols-4 gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => handleBadgeChange(activeRec.id, undefined)}
                      className={`py-2 rounded-xl border font-semibold cursor-pointer ${
                        !activeRec.badge
                          ? 'bg-[#2D3025] text-white border-[#2D3025]'
                          : 'bg-white text-[#2D3025] border-[#DFDBD0]'
                      }`}
                    >
                      None
                    </button>
                    {(['silver', 'gold', 'platinum'] as const).map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => handleBadgeChange(activeRec.id, tier)}
                        className={`py-1.5 rounded-xl border flex items-center justify-center cursor-pointer ${
                          activeRec.badge === tier
                            ? 'bg-[#FAF6EC] border-[#800020] ring-1 ring-[#800020]'
                            : 'bg-white border-[#DFDBD0]'
                        }`}
                      >
                        <PremiumBadge type={tier} compact />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Editorial Status */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5B5D51]">
                    Editorial status
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 text-xs">
                    {(['APPROVED', 'CANDIDATE', 'NEEDS RESEARCH', 'RETIRED'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleStatusChange(activeRec.id, st)}
                        className={`py-2 px-2 rounded-xl border font-semibold cursor-pointer ${
                          activeStatus === st
                            ? 'bg-[#800020] text-white border-[#800020]'
                            : 'bg-white text-[#2D3025] border-[#DFDBD0] hover:border-[#800020]'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Descriptions */}
                <div className="space-y-3 text-sm">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5B5D51] block mb-1">
                      Summary
                    </span>
                    <p className="p-3.5 rounded-xl bg-white border border-[#E4E0D6] text-[#2D3025] leading-relaxed">
                      {activeRec.shortDescription || 'No summary written yet.'}
                    </p>
                  </div>
                  {activeRec.longDescription && (
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5B5D51] block mb-1">
                        Full story
                      </span>
                      <p className="p-3.5 rounded-xl bg-white border border-[#E4E0D6] text-[#4A4C40] leading-relaxed max-h-44 overflow-y-auto">
                        {activeRec.longDescription}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </aside>
          </div>
        );
      })()}

      {/* Preserved Modals */}
      <RecommendationEditorModal
        isOpen={isEditorOpen}
        activeCountryCode={activeCountryCode}
        initialRecommendation={editingRec}
        currentStatus={editingRec ? (getEditorialStatus(editingRec) as any) : 'CANDIDATE'}
        onClose={() => setIsEditorOpen(false)}
        onSave={handleSaveFromEditor}
        onDeleteDraft={handleDeleteFromEditor}
      />

      <CandidateDiscoveryModal
        isOpen={isDiscoveryOpen}
        onClose={() => setIsDiscoveryOpen(false)}
        existingRecommendations={allRecs}
        onAdvanceCandidates={(newRecs) => {
          setLocalCustomRecs((prev) => [...newRecs, ...prev]);
          if (newRecs.length > 0) {
            setSelectedRecId(newRecs[0].id);
            setToastNotification({
              message: `Added ${newRecs.length} candidate place(s) to Recommendations.`,
              type: 'success',
            });
          }
        }}
      />

      <DayPlanComposerModal
        isOpen={isComposerOpen}
        onClose={() => setIsComposerOpen(false)}
        onPlanCreated={(plan) => {
          setToastNotification({
            message: `Created Day-Plan “${plan.title}” (${plan.stops.length} stops).`,
            type: 'success',
          });
        }}
      />
    </div>
  );
}
