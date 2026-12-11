import React, { useState, useMemo, useEffect } from 'react';
import { Compass, Search, Filter, Edit, Eye, CheckCircle2, AlertCircle, Sparkles, Tag, Plus, ShieldCheck, AlertTriangle, X, Award } from 'lucide-react';
import PremiumBadge from '../PremiumBadge';
import { Recommendation, Category } from '../../types';
import { INITIAL_RECOMMENDATIONS } from '../../constants';
import { draftExpansionPool } from '../../data/recommendations/serbia/draft_expansion';
import { RecommendationEditorModal } from './RecommendationEditorModal';
import { CandidateDiscoveryModal } from './CandidateDiscoveryModal';
import { DayPlanComposerModal } from './DayPlanComposerModal';
import { calculateRecommendationCompleteness } from './utils/scoring';
import { getLocalStudioDrafts, saveLocalStudioDraft, removeLocalStudioDraft, sanitizeStudioDraft, STUDIO_DRAFT_SCHEMA_VERSION, STORAGE_KEY_DRAFT_SCHEMA_VERSION } from '../../lib/recommendationWorkflowService';
import { safeStorage } from '../../lib/safeStorage';
import { isPublishedRecommendation } from '../../lib/idemo007v2/dayPlanComposer';
import { CountryIsoCode, COUNTRY_BY_CODE } from '../../config/countries';
import { isRecordForCountry } from '../../lib/destinationIsolation';
import { countryCodeToId } from '../../lib/studioCountryScopeService';

interface StudioRecommendationsProps {
  activeCountryCode?: CountryIsoCode;
  customRecommendations?: Recommendation[];
  editorialStatuses?: Record<string, 'CANDIDATE' | 'NEEDS RESEARCH' | 'APPROVED' | 'MERGE CANDIDATE' | 'RETIRED'>;
  onUpdateEditorialStatuses?: (statuses: Record<string, 'CANDIDATE' | 'NEEDS RESEARCH' | 'APPROVED' | 'MERGE CANDIDATE' | 'RETIRED'>) => void;
  onAddCustomRecommendation?: (rec: Recommendation) => void;
  targetRecId?: string;
  onPreviewInTravelerApp?: (recId: string) => void;
}

export function StudioRecommendations({
  activeCountryCode = 'RS',
  customRecommendations = [],
  editorialStatuses = {},
  onUpdateEditorialStatuses,
  onAddCustomRecommendation,
  targetRecId,
  onPreviewInTravelerApp
}: StudioRecommendationsProps) {
  const activeCountryId = countryCodeToId(activeCountryCode);
  const activeCountryMeta = COUNTRY_BY_CODE[activeCountryCode] || COUNTRY_BY_CODE.RS;
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [quickPreset, setQuickPreset] = useState<'ALL' | 'PLANNING_POOL' | 'NEEDS_REVIEW' | 'RETIRED'>('ALL');
  const [selectedRecId, setSelectedRecId] = useState<string | null>(null);
  const [toastNotification, setToastNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Auto-dismiss parent toast notification after 3 seconds
  useEffect(() => {
    if (toastNotification) {
      const timer = setTimeout(() => {
        setToastNotification(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [toastNotification]);

  useEffect(() => {
    if (targetRecId) {
      setSelectedRecId(targetRecId);
      setSelectedCategory('ALL');
      setSelectedStatus('ALL');
    }
  }, [targetRecId]);

  // Editor Modal state
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isDiscoveryOpen, setIsDiscoveryOpen] = useState(false);
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [editingRec, setEditingRec] = useState<Recommendation | null>(null);
  const [localCustomRecs, setLocalCustomRecs] = useState<Recommendation[]>([]);

  // Load persisted Studio recommendation drafts on mount
  useEffect(() => {
    try {
      const drafts = getLocalStudioDrafts();
      if (drafts && drafts.length > 0) {
        let dirty = false;
        const parsedRecs: Recommendation[] = drafts.map((d: any) => {
          const sanitized = sanitizeStudioDraft(d);
          if (sanitized !== d) {
            dirty = true;
          }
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
            image: item.image || item.imageUrl || 'https://images.unsplash.com/photo-1516483638261-f4dbaf036963?auto=format&fit=crop&q=80&w=1200',
            duration: item.duration !== undefined ? item.duration : '1-2 hours',
            travelTime: typeof item.travelTime === 'string' ? item.travelTime : (typeof item.travel_time === 'string' ? item.travel_time : ''),
            travelTimeMinutes: typeof item.travelTimeMinutes === 'number' ? item.travelTimeMinutes : (typeof item.travel_time_minutes === 'number' ? item.travel_time_minutes : undefined),
            estimatedCost: item.estimatedCost || '$$',
            preferredTransport: item.preferredTransport || 'Taxi / Walk',
            coordinates: (item.coordinates && typeof item.coordinates.lat === 'number' && typeof item.coordinates.lng === 'number')
              ? item.coordinates
              : (typeof item.latitude === 'number' && typeof item.longitude === 'number'
                ? { lat: item.latitude, lng: item.longitude }
                : (typeof item.lat === 'number' && typeof item.lng === 'number'
                  ? { lat: item.lat, lng: item.lng }
                  : undefined)),
            publicationStatus: item.publicationStatus || 'RESEARCH_CANDIDATE',
            serviceAreaId: item.serviceAreaId || 'sa-serbia-belgrade',
          };
        });

        if (dirty) {
          try {
            parsedRecs.forEach((r) => {
              saveLocalStudioDraft(r);
            });
          } catch (e) {
            console.warn('[StudioRecommendations] Failed to write sanitized draft:', e);
          }
        }

        try {
          safeStorage.setItem(STORAGE_KEY_DRAFT_SCHEMA_VERSION, String(STUDIO_DRAFT_SCHEMA_VERSION));
        } catch (e) {}

        setLocalCustomRecs(parsedRecs);
      }
    } catch (err) {
      console.warn('[StudioRecommendations] Error loading local Studio drafts:', err);
    }
  }, []);

  // Combine recommendations strictly isolated to the active country workspace
  const allRecs = useMemo(() => {
    const combined =
      activeCountryCode === 'RS'
        ? [...localCustomRecs, ...customRecommendations, ...INITIAL_RECOMMENDATIONS, ...draftExpansionPool]
        : [...localCustomRecs, ...customRecommendations];

    const map = new Map<string, Recommendation>();
    combined.forEach(r => {
      if (!r || !r.id || map.has(r.id)) return;
      const belongs = isRecordForCountry(activeCountryId, r as any, {
        isKnownCanonicalSerbiaRecord: activeCountryCode === 'RS' && INITIAL_RECOMMENDATIONS.some((i) => i.id === r.id),
        idCandidates: [r.id, r.serviceAreaId],
        textCandidates: [r.location, r.title],
      });
      if (belongs) {
        map.set(r.id, r);
      }
    });
    return Array.from(map.values());
  }, [customRecommendations, localCustomRecs, activeCountryCode, activeCountryId]);

  // Preset Count Memos
  const planningPoolCount = useMemo(() => {
    return allRecs.filter(r => isPublishedRecommendation(r)).length;
  }, [allRecs]);

  const needsReviewCount = useMemo(() => {
    return allRecs.filter(r => {
      const currentStat = editorialStatuses[r.id] || (INITIAL_RECOMMENDATIONS.some(i => i.id === r.id && (i.publicationStatus === 'CANONICAL' || i.publicationStatus === 'PUBLISHED')) ? 'APPROVED' : 'CANDIDATE');
      return (
        currentStat === 'CANDIDATE' ||
        currentStat === 'NEEDS RESEARCH' ||
        currentStat === 'MERGE CANDIDATE' ||
        r.publicationStatus === 'RESEARCH_CANDIDATE' ||
        r.publicationStatus === 'NEEDS_ADDITIONAL_RESEARCH' ||
        r.publicationStatus === 'NEEDS_EDITORIAL_IMPROVEMENT'
      );
    }).length;
  }, [allRecs, editorialStatuses]);

  const retiredCount = useMemo(() => {
    return allRecs.filter(r => {
      const currentStat = editorialStatuses[r.id] || (INITIAL_RECOMMENDATIONS.some(i => i.id === r.id && (i.publicationStatus === 'CANONICAL' || i.publicationStatus === 'PUBLISHED')) ? 'APPROVED' : 'CANDIDATE');
      return currentStat === 'RETIRED' || r.publicationStatus === 'RETIRED';
    }).length;
  }, [allRecs, editorialStatuses]);

  const filteredRecs = useMemo(() => {
    return allRecs.filter(r => {
      const titleMatch = r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.id.toLowerCase().includes(searchQuery.toLowerCase());
      
      const catMatch = selectedCategory === 'ALL' || r.category === selectedCategory;
      
      const currentStat = editorialStatuses[r.id] || (INITIAL_RECOMMENDATIONS.some(i => i.id === r.id && (i.publicationStatus === 'CANONICAL' || i.publicationStatus === 'PUBLISHED')) ? 'APPROVED' : 'CANDIDATE');

      let presetMatch = true;
      if (quickPreset === 'PLANNING_POOL') {
        presetMatch = isPublishedRecommendation(r);
      } else if (quickPreset === 'NEEDS_REVIEW') {
        presetMatch = (
          currentStat === 'CANDIDATE' ||
          currentStat === 'NEEDS RESEARCH' ||
          currentStat === 'MERGE CANDIDATE' ||
          r.publicationStatus === 'RESEARCH_CANDIDATE' ||
          r.publicationStatus === 'NEEDS_ADDITIONAL_RESEARCH' ||
          r.publicationStatus === 'NEEDS_EDITORIAL_IMPROVEMENT'
        );
      } else if (quickPreset === 'RETIRED') {
        presetMatch = currentStat === 'RETIRED' || r.publicationStatus === 'RETIRED';
      }

      let statusMatch = false;
      if (selectedStatus === 'RETIRED') {
        statusMatch = currentStat === 'RETIRED' || r.publicationStatus === 'RETIRED';
      } else {
        if ((currentStat === 'RETIRED' || r.publicationStatus === 'RETIRED') && quickPreset !== 'RETIRED') {
          statusMatch = false;
        } else if (selectedStatus === 'ALL') {
          statusMatch = true;
        } else {
          statusMatch = currentStat === selectedStatus;
        }
      }

      return titleMatch && catMatch && presetMatch && statusMatch;
    });
  }, [allRecs, searchQuery, selectedCategory, selectedStatus, editorialStatuses, quickPreset]);

  const activeRec = useMemo(() => {
    return allRecs.find(r => r.id === selectedRecId) || filteredRecs[0] || allRecs[0];
  }, [allRecs, filteredRecs, selectedRecId]);

  const handleStatusChange = (recId: string, newStatus: 'CANDIDATE' | 'NEEDS RESEARCH' | 'APPROVED' | 'MERGE CANDIDATE' | 'RETIRED') => {
    if (onUpdateEditorialStatuses) {
      const next = { ...editorialStatuses, [recId]: newStatus };
      onUpdateEditorialStatuses(next);
    }
  };

  const handleBadgeChange = (recId: string, badgeTier?: 'silver' | 'gold' | 'platinum') => {
    const target = allRecs.find(r => r.id === recId);
    if (!target) return;
    const currentSt = editorialStatuses[recId] || (INITIAL_RECOMMENDATIONS.some(i => i.id === recId && (i.publicationStatus === 'CANONICAL' || i.publicationStatus === 'PUBLISHED')) ? 'APPROVED' : 'CANDIDATE');
    const updated: Recommendation = {
      ...target,
      badge: badgeTier
    };
    handleSaveFromEditor(updated, currentSt as any);
  };

  const handleCreateNew = () => {
    setEditingRec(null);
    setIsEditorOpen(true);
  };

  const handleEditActive = () => {
    if (activeRec) {
      setEditingRec(activeRec);
      setIsEditorOpen(true);
    }
  };

  const handleSaveFromEditor = (savedRec: Recommendation, status: 'CANDIDATE' | 'NEEDS RESEARCH' | 'APPROVED' | 'RETIRED') => {
    if (status === 'RETIRED') {
      handleDeleteFromEditor(savedRec.id);
      return;
    }

    const countryTaggedRec: Recommendation = {
      ...savedRec,
      countryCode: savedRec.countryCode || activeCountryCode,
    };

    // Persist to safeStorage as Studio draft
    try {
      saveLocalStudioDraft(countryTaggedRec);
    } catch (err) {
      console.warn('[StudioRecommendations] Failed to save local draft:', err);
    }
    savedRec = countryTaggedRec;

    // If candidate was proposed by a partner and Curator approves it, strictly lock & co-assign proposing partner only
    if (status === 'APPROVED') {
      const pId = (savedRec as any).proposedByPartnerId || savedRec.exclusivePartnerId;
      const pCode = (savedRec as any).proposedByPartnerCode;
      const pName = (savedRec as any).proposedByPartnerName;
      if (pId || pCode || pName) {
        savedRec.exclusivePartnerId = pId || savedRec.exclusivePartnerId || null;
        savedRec.isPartnerProprietary = true;
        try {
          saveLocalStudioDraft(savedRec);
        } catch {
          // ignore
        }
        try {
          const rawPartners = safeStorage.getItem('idemo_portal_partners');
          if (rawPartners) {
            const partnersList = JSON.parse(rawPartners);
            const pIdx = partnersList.findIndex((p: any) =>
              (pId && p.id === pId) ||
              (pCode && (p.pin === pCode || p.id?.toUpperCase() === pCode.toUpperCase())) ||
              (pName && p.name?.toLowerCase() === pName.toLowerCase())
            );
            if (pIdx !== -1) {
              if (!Array.isArray(partnersList[pIdx].assignedRecs)) {
                partnersList[pIdx].assignedRecs = [];
              }
              if (!partnersList[pIdx].assignedRecs.includes(savedRec.id)) {
                partnersList[pIdx].assignedRecs.push(savedRec.id);
                safeStorage.setItem('idemo_portal_partners', JSON.stringify(partnersList));
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(new Event('idemo_partners_updated'));
                }
              }
            }
          }
        } catch (e) {
          console.warn('[StudioRecommendations] Failed to co-assign proposing partner:', e);
        }
      }
    }

    // Add to local custom recs state if not present
    setLocalCustomRecs(prev => {
      const idx = prev.findIndex(r => r.id === savedRec.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = savedRec;
        return copy;
      }
      return [savedRec, ...prev];
    });

    if (onAddCustomRecommendation) {
      onAddCustomRecommendation(savedRec);
    }

    if (onUpdateEditorialStatuses) {
      onUpdateEditorialStatuses({ ...editorialStatuses, [savedRec.id]: status });
    }

    setSelectedRecId(savedRec.id);

    // Show persistent notification on Recommendations Desk for 3 seconds
    setToastNotification({
      message: 'Draft saved successfully — AMBER / NEEDS RESEARCH',
      type: 'success'
    });
  };

  const handleDeleteFromEditor = (draftId: string) => {
    try {
      removeLocalStudioDraft(draftId);
    } catch (err) {
      console.warn('[StudioRecommendations] Failed to remove local draft:', err);
    }

    if (onUpdateEditorialStatuses) {
      onUpdateEditorialStatuses({ ...editorialStatuses, [draftId]: 'RETIRED' });
    }

    setLocalCustomRecs(prev => prev.filter(r => r.id !== draftId && r.dbId !== draftId));

    if (selectedRecId === draftId) {
      setSelectedRecId(null);
    }

    setToastNotification({
      message: 'Recommendation retired and removed from active desk',
      type: 'success'
    });
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification Banner */}
      {toastNotification && (
        <div className="p-4 bg-[#1E2E20] text-white border border-[#2D4530] rounded-2xl shadow-lg flex items-center justify-between gap-3 transition-all animate-in fade-in slide-in-from-top duration-200">
          <div className="flex items-center gap-3">
            <CheckCircle2 size={18} className="text-[#C5A059] shrink-0" />
            <span className="font-mono text-xs font-bold">{toastNotification.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastNotification(null)}
            className="p-1 hover:bg-[#2D4530] rounded-lg transition-colors cursor-pointer text-[#8C8A7D] hover:text-white"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-bold text-[#1E2E20] tracking-tight">
            Destinations Desk (Curated spots & experiences)
          </h1>
          <p className="text-[#8C8A7D] text-xs sm:text-sm font-sans mt-0.5">
            Manage, review, and audit curated destinations (authentic spots & heritage) across Serbia.
          </p>
        </div>

        <div className="flex items-center gap-3 font-mono text-xs">
          <button
            onClick={() => setIsComposerOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-[#800020] text-white hover:bg-[#600018] font-bold flex items-center gap-2 cursor-pointer transition-all shadow-xs active:scale-95"
          >
            <Sparkles size={15} className="text-[#C5A059]" />
            <span>Compose Day-Plan</span>
          </button>

          <button
            onClick={() => setIsDiscoveryOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-white border border-[#23251E] text-[#1E2E20] hover:bg-[#FAF9F5] font-bold flex items-center gap-2 cursor-pointer transition-all shadow-xs active:scale-95"
          >
            <Compass size={15} className="text-[#C5A059]" />
            <span>Discover Candidates</span>
          </button>

          <button
            onClick={handleCreateNew}
            className="px-4 py-2.5 rounded-xl bg-[#23251E] hover:bg-[#32352B] text-white font-bold flex items-center gap-2 cursor-pointer transition-all shadow-xs active:scale-95"
          >
            <Plus size={15} className="text-[#C5A059]" />
            <span>Create Recommendation</span>
          </button>

          <span className="px-3 py-2 rounded-xl bg-white border border-[#E5E3DB] font-bold text-[#1E2E20]">
            Total Items: {allRecs.length}
          </span>
        </div>
      </div>

      {/* Quick-Filter Presets Bar */}
      <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
        <button
          type="button"
          onClick={() => {
            setQuickPreset('ALL');
            setSelectedStatus('ALL');
          }}
          className={`px-3 py-2 rounded-xl font-bold transition-all cursor-pointer ${
            quickPreset === 'ALL'
              ? 'bg-[#23251E] text-white shadow-xs'
              : 'bg-white border border-[#E5E3DB] text-[#8C8A7D] hover:text-[#1E2E20] hover:bg-[#FAF9F5]'
          }`}
        >
          ALL ({allRecs.length})
        </button>

        <button
          type="button"
          onClick={() => {
            setQuickPreset('PLANNING_POOL');
            setSelectedStatus('ALL');
          }}
          className={`px-3 py-2 rounded-xl font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
            quickPreset === 'PLANNING_POOL'
              ? 'bg-[#1E2E20] text-[#C5A059] border border-[#2D4530] shadow-xs'
              : 'bg-white border border-[#E5E3DB] text-[#1E2E20] hover:bg-[#FAF9F5]'
          }`}
        >
          <ShieldCheck size={14} className="text-[#C5A059]" />
          <span>PLANNING POOL ({planningPoolCount})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setQuickPreset('NEEDS_REVIEW');
            setSelectedStatus('ALL');
          }}
          className={`px-3 py-2 rounded-xl font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
            quickPreset === 'NEEDS_REVIEW'
              ? 'bg-[#800020] text-white shadow-xs'
              : 'bg-white border border-[#E5E3DB] text-[#8C8A7D] hover:text-[#1E2E20] hover:bg-[#FAF9F5]'
          }`}
        >
          <AlertCircle size={14} className={quickPreset === 'NEEDS_REVIEW' ? 'text-white' : 'text-[#800020]'} />
          <span>NEEDS REVIEW ({needsReviewCount})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setQuickPreset('RETIRED');
            setSelectedStatus('RETIRED');
          }}
          className={`px-3 py-2 rounded-xl font-bold transition-all cursor-pointer ${
            quickPreset === 'RETIRED'
              ? 'bg-[#8C8A7D] text-white shadow-xs'
              : 'bg-white border border-[#E5E3DB] text-[#8C8A7D] hover:text-[#1E2E20] hover:bg-[#FAF9F5]'
          }`}
        >
          RETIRED ({retiredCount})
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-[#E5E3DB] rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row items-center gap-3">
        {/* Search */}
        <div className="relative flex-1 w-full">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, ID, or location..."
            className="w-full h-10 pl-9 pr-4 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-xs font-mono text-[#1E2E20] outline-none"
          />
          <Search size={14} className="absolute left-3 top-3 text-[#8C8A7D]" />
        </div>

        {/* Category Dropdown */}
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-xs font-mono text-[#1E2E20] outline-none cursor-pointer w-full sm:w-auto"
        >
          <option value="ALL">All Categories</option>
          {Object.values(Category).map(c => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        {/* Status Dropdown */}
        <select
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
          className="h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-xs font-mono text-[#1E2E20] outline-none cursor-pointer w-full sm:w-auto"
        >
          <option value="ALL">All Statuses</option>
          <option value="APPROVED">APPROVED</option>
          <option value="CANDIDATE">CANDIDATE</option>
          <option value="NEEDS RESEARCH">NEEDS RESEARCH</option>
          <option value="MERGE CANDIDATE">MERGE CANDIDATE</option>
          <option value="RETIRED">RETIRED</option>
        </select>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recommendations List Table */}
        <div className="lg:col-span-2 bg-white border border-[#E5E3DB] rounded-3xl overflow-hidden shadow-xs">
          <div className="max-h-[600px] overflow-y-auto no-scrollbar divide-y divide-[#E5E3DB]">
            {filteredRecs.map(rec => {
              const isSelected = activeRec && activeRec.id === rec.id;
              const status = editorialStatuses[rec.id] || (INITIAL_RECOMMENDATIONS.some(i => i.id === rec.id && (i.publicationStatus === 'CANONICAL' || i.publicationStatus === 'PUBLISHED')) ? 'APPROVED' : 'CANDIDATE');
              const completeness = calculateRecommendationCompleteness(rec, status);

              return (
                <div
                  key={rec.id}
                  onClick={() => setSelectedRecId(rec.id)}
                  className={`p-4 transition-all cursor-pointer flex items-center justify-between gap-4 ${
                    isSelected ? 'bg-[#FAF9F5] border-l-4 border-l-[#8A1F1F]' : 'hover:bg-[#FAF9F5]/60'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="font-mono text-[9px] font-bold uppercase text-[#8C8A7D]">
                        #{rec.id}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#FAF9F5] border border-[#E5E3DB] text-[9px] font-mono uppercase font-bold text-[#8A1F1F]">
                        {rec.category}
                      </span>
                      {rec.badge && (
                        <PremiumBadge type={rec.badge} compact />
                      )}
                      {(rec.proposedByPartnerName || rec.source === 'partner_proposal') && (
                        <span className="px-1.5 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[8.5px] font-mono font-bold text-amber-900 flex items-center gap-1">
                          <span>Partner Proposal</span>
                          {rec.proposedByPartnerName && (
                            <span className="font-normal text-amber-800">· {rec.proposedByPartnerName}</span>
                          )}
                          {rec.proposalType === 'PACKAGE' && (
                            <span className="bg-amber-200/80 px-1 rounded text-[7.5px] font-bold">PACKAGE</span>
                          )}
                        </span>
                      )}
                    </div>
                    <h4 className="font-serif font-bold text-sm text-[#1E2E20] truncate">
                      {rec.title}
                    </h4>
                    <p className="text-[11px] text-[#8C8A7D] truncate mt-0.5">
                      {rec.location} • {rec.duration || '2-3 hours'}
                    </p>
                  </div>

                  <div className="shrink-0 flex items-center gap-2">
                    <span className={`text-[9px] font-mono px-2 py-0.5 rounded-md font-bold border ${
                      completeness.scorePercentage >= 90 ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9]' :
                      completeness.scorePercentage >= 70 ? 'bg-[#FFF8E1] text-[#F57F17] border-[#FFE082]' :
                      'bg-[#FFEBEE] text-[#C62828] border-[#FFCDD2]'
                    }`}>
                      {completeness.scorePercentage}% Complete
                    </span>

                    <span className={`text-[9.5px] font-mono px-2.5 py-1 rounded-full uppercase font-bold border ${
                      status === 'APPROVED' ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9]' :
                      status === 'NEEDS RESEARCH' ? 'bg-[#FFEBEE] text-[#C62828] border-[#FFCDD2]' :
                      'bg-[#FFF8E1] text-[#F57F17] border-[#FFE082]'
                    }`}>
                      {status}
                    </span>
                  </div>
                </div>
              );
            })}

            {filteredRecs.length === 0 && (
              <div className="p-8 text-center space-y-3">
                <p className="text-[#8C8A7D] font-mono text-xs">
                  {activeCountryCode !== 'RS' && allRecs.length === 0
                    ? `No ${activeCountryMeta.brandTitle} recommendations curated yet. Start by creating your first draft or running Agent 007 for ${activeCountryMeta.name.en}.`
                    : 'No recommendations match your query filter.'}
                </p>
                {activeCountryCode !== 'RS' && allRecs.length === 0 && (
                  <button
                    type="button"
                    onClick={handleCreateNew}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#23251E] hover:bg-[#32352B] text-white font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
                  >
                    <Sparkles size={14} className="text-[#C5A059]" />
                    <span>Create First {activeCountryMeta.name.en} Recommendation</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Inspector Panel */}
        {activeRec && (() => {
          const activeStatus = editorialStatuses[activeRec.id] || (INITIAL_RECOMMENDATIONS.some(i => i.id === activeRec.id && (i.publicationStatus === 'CANONICAL' || i.publicationStatus === 'PUBLISHED')) ? 'APPROVED' : 'CANDIDATE');
          const completeness = calculateRecommendationCompleteness(activeRec, activeStatus);

          return (
            <div className="bg-white border border-[#E5E3DB] rounded-3xl p-6 shadow-xs space-y-5">
              <div className="border-b border-[#E5E3DB] pb-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase font-bold text-[#8C8A7D]">
                    ID: #{activeRec.id}
                  </span>
                  <span className="text-[10px] font-mono uppercase font-bold text-[#8A1F1F]">
                    {activeRec.category}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-serif text-xl font-bold text-[#1E2E20]">
                    {activeRec.title}
                  </h3>
                  {activeRec.badge && (
                    <div className="shrink-0 mt-0.5">
                      <PremiumBadge type={activeRec.badge} compact />
                    </div>
                  )}
                </div>
                <p className="text-xs text-[#8C8A7D] font-mono">
                  {activeRec.location}
                </p>

                {(activeRec.proposedByPartnerName || activeRec.source === 'partner_proposal') && (
                  <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[9px] uppercase font-bold text-amber-900">
                        Origin: Partner Proposal {activeRec.proposalType === 'PACKAGE' ? '(Package Tour)' : '(New Spot)'}
                      </span>
                      <span className="font-mono text-[9px] font-bold text-amber-900 bg-amber-200/60 px-1.5 py-0.5 rounded">
                        {activeRec.proposedByPartnerCode || 'IDM-PTR'}
                      </span>
                    </div>
                    <p className="text-xs font-sans text-amber-950 font-medium">
                      Proposed by: <span className="font-bold">{activeRec.proposedByPartnerName || 'Testing Partner'}</span>
                    </p>
                    <p className="text-[10px] text-amber-800/80 font-sans leading-tight">
                      Reviewed by Curator in Recommendations desk. Approving will automatically co-assign this proposing partner.
                    </p>
                  </div>
                )}

                <button
                  onClick={handleEditActive}
                  className="w-full py-2 px-3 rounded-xl bg-[#23251E] hover:bg-[#32352B] text-white font-mono text-xs font-bold uppercase flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs active:scale-95"
                >
                  <Edit size={14} className="text-[#C5A059]" />
                  <span>Open in Recommendation Editor</span>
                </button>
              </div>

              {/* Recommendation Completeness Score Card */}
              <div className="p-4 bg-[#FAF9F5] border border-[#E5E3DB] rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9.5px] uppercase font-bold text-[#8C8A7D]">
                    Completeness Score
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full font-mono text-[9.5px] font-bold border ${
                    completeness.scorePercentage >= 90 ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9]' :
                    completeness.scorePercentage >= 70 ? 'bg-[#FFF8E1] text-[#F57F17] border-[#FFE082]' :
                    'bg-[#FFEBEE] text-[#C62828] border-[#FFCDD2]'
                  }`}>
                    {completeness.scorePercentage}% Complete
                  </span>
                </div>

                <div className="w-full bg-[#E5E3DB] h-2 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      completeness.scorePercentage >= 90 ? 'bg-[#2E7D32]' :
                      completeness.scorePercentage >= 70 ? 'bg-[#C5A059]' :
                      'bg-[#8A1F1F]'
                    }`}
                    style={{ width: `${completeness.scorePercentage}%` }}
                  />
                </div>

                {/* Completed / Missing Stats */}
                <div className="space-y-1.5 font-mono text-[11px] pt-1">
                  <div className="flex items-center justify-between text-[#2E7D32]">
                    <span className="flex items-center gap-1 font-bold">
                      <CheckCircle2 size={12} /> Completed Criteria:
                    </span>
                    <span className="font-bold">{completeness.completedItems.length} / {completeness.items.length}</span>
                  </div>

                  {completeness.missingItems.length > 0 && (
                    <div className="mt-2 text-[#8A1F1F] bg-[#FFEBEE]/60 p-2 rounded-xl border border-[#FFCDD2] space-y-1">
                      <span className="flex items-center gap-1 font-bold text-[10px] uppercase">
                        <AlertTriangle size={12} /> Missing ({completeness.missingItems.length}):
                      </span>
                      <ul className="list-disc list-inside text-[10.5px] space-y-0.5">
                        {completeness.missingItems.slice(0, 3).map((m, idx) => (
                          <li key={idx} className="truncate">{m}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Publication Eligibility status */}
                  <div className="pt-2 flex items-center justify-between text-[10px]">
                    <span className="text-[#8C8A7D]">Package Release Eligibility:</span>
                    <span className={`font-bold px-2 py-0.5 rounded-md ${
                      completeness.isPublicationEligible
                        ? 'bg-[#E8F5E9] text-[#2E7D32]'
                        : 'bg-[#FFF8E1] text-[#F57F17]'
                    }`}>
                      {completeness.isPublicationEligible ? 'RELEASE READY' : 'INELIGIBLE'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Traveler Preview Action */}
              {onPreviewInTravelerApp && (
                <button
                  onClick={() => onPreviewInTravelerApp(activeRec.id)}
                  className="w-full py-2.5 px-4 bg-[#23251E] hover:bg-[#32352B] text-[#C5A059] border border-[#C5A059]/30 rounded-xl font-mono text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs active:scale-98"
                >
                  <Eye size={14} />
                  <span>Preview in Traveler App</span>
                </button>
              )}

              {/* Quick Curator Distinction Badge Affixing */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block font-mono text-[9.5px] uppercase font-bold text-[#8C8A7D]">
                    Curator Distinction Badge
                  </label>
                  <span className="font-mono text-[9px] text-[#8C8A7D] font-bold">
                    {activeRec.badge ? activeRec.badge.toUpperCase() : 'STANDARD (NONE)'}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5 font-mono text-[10px]">
                  <button
                    type="button"
                    onClick={() => handleBadgeChange(activeRec.id, undefined)}
                    className={`py-2 px-1 rounded-xl border text-center font-bold uppercase transition-all cursor-pointer ${
                      !activeRec.badge
                        ? 'bg-[#23251E] text-white border-[#23251E]'
                        : 'bg-[#FAF9F5] text-[#1E2E20] border-[#E5E3DB] hover:border-[#23251E]/30'
                    }`}
                  >
                    None
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBadgeChange(activeRec.id, 'silver')}
                    className={`py-1.5 px-1 rounded-xl border text-center font-bold uppercase transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                      activeRec.badge === 'silver'
                        ? 'bg-[#CAD2C5]/30 border-[#94A3B8] ring-2 ring-[#94A3B8]'
                        : 'bg-[#FAF9F5] text-[#475569] border-[#E5E3DB] hover:border-[#94A3B8]'
                    }`}
                  >
                    <PremiumBadge type="silver" compact />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBadgeChange(activeRec.id, 'gold')}
                    className={`py-1.5 px-1 rounded-xl border text-center font-bold uppercase transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                      activeRec.badge === 'gold'
                        ? 'bg-[#FDE68A]/30 border-[#D97706] ring-2 ring-[#D97706]'
                        : 'bg-[#FAF9F5] text-[#92400E] border-[#E5E3DB] hover:border-[#D97706]'
                    }`}
                  >
                    <PremiumBadge type="gold" compact />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBadgeChange(activeRec.id, 'platinum')}
                    className={`py-1.5 px-1 rounded-xl border text-center font-bold uppercase transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                      activeRec.badge === 'platinum'
                        ? 'bg-[#E0E7FF]/40 border-[#4338CA] ring-2 ring-[#4338CA]'
                        : 'bg-[#FAF9F5] text-[#3730A3] border-[#E5E3DB] hover:border-[#4338CA]'
                    }`}
                  >
                    <PremiumBadge type="platinum" compact />
                  </button>
                </div>
              </div>

            {/* Quick Status Setter */}
            <div>
              <label className="block font-mono text-[9.5px] uppercase font-bold text-[#8C8A7D] mb-1.5">
                Editorial Lifecycle Status
              </label>
              <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                {(['APPROVED', 'CANDIDATE', 'NEEDS RESEARCH', 'RETIRED'] as const).map(st => {
                  const currentSt = editorialStatuses[activeRec.id] || (INITIAL_RECOMMENDATIONS.some(i => i.id === activeRec.id && (i.publicationStatus === 'CANONICAL' || i.publicationStatus === 'PUBLISHED')) ? 'APPROVED' : 'CANDIDATE');
                  const isCurrent = currentSt === st;
                  return (
                    <button
                      key={st}
                      onClick={() => handleStatusChange(activeRec.id, st)}
                      className={`p-2 rounded-xl border text-center font-bold uppercase transition-all cursor-pointer ${
                        isCurrent
                          ? 'bg-[#23251E] text-white border-[#23251E]'
                          : 'bg-[#FAF9F5] text-[#1E2E20] border-[#E5E3DB] hover:border-[#23251E]/30'
                      }`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Description previews */}
            <div className="space-y-3 text-xs">
              <div>
                <span className="font-mono text-[9.5px] uppercase font-bold text-[#8C8A7D] block mb-1">
                  Short Description
                </span>
                <p className="p-3 bg-[#FAF9F5] rounded-xl border border-[#E5E3DB] text-[#1E2E20] leading-relaxed">
                  {activeRec.shortDescription}
                </p>
              </div>

              <div>
                <span className="font-mono text-[9.5px] uppercase font-bold text-[#8C8A7D] block mb-1">
                  Long Description
                </span>
                <p className="p-3 bg-[#FAF9F5] rounded-xl border border-[#E5E3DB] text-[#1E2E20] leading-relaxed max-h-40 overflow-y-auto no-scrollbar">
                  {activeRec.longDescription}
                </p>
              </div>
            </div>

            {/* Metadata Footer */}
            <div className="pt-3 border-t border-[#E5E3DB] grid grid-cols-2 gap-2 text-[10.5px] font-mono text-[#8C8A7D]">
              <div>
                <span>Duration:</span> <strong className="text-[#1E2E20]">{activeRec.duration || '2-3 hours'}</strong>
              </div>
              <div>
                <span>Est. Cost:</span> <strong className="text-[#1E2E20]">{activeRec.estimatedCost || 'Free / Standard'}</strong>
              </div>
            </div>
          </div>
        );
      })()}
      </div>

      {/* Recommendation Editor Modal */}
      <RecommendationEditorModal
        isOpen={isEditorOpen}
        activeCountryCode={activeCountryCode}
        initialRecommendation={editingRec}
        currentStatus={editingRec ? (editorialStatuses[editingRec.id] as any || (INITIAL_RECOMMENDATIONS.some(i => i.id === editingRec.id && (i.publicationStatus === 'CANONICAL' || i.publicationStatus === 'PUBLISHED')) ? 'APPROVED' : 'CANDIDATE')) : 'CANDIDATE'}
        onClose={() => setIsEditorOpen(false)}
        onSave={handleSaveFromEditor}
        onDeleteDraft={handleDeleteFromEditor}
      />

      {/* Candidate Discovery Modal */}
      <CandidateDiscoveryModal
        isOpen={isDiscoveryOpen}
        onClose={() => setIsDiscoveryOpen(false)}
        existingRecommendations={allRecs}
        onAdvanceCandidates={(newRecs) => {
          setLocalCustomRecs(prev => [...newRecs, ...prev]);
          if (newRecs.length > 0) {
            setSelectedRecId(newRecs[0].id);
            setToastNotification({
              message: `Advanced ${newRecs.length} research candidates to Recommendations Desk (AMBER)`,
              type: 'success',
            });
          }
        }}
      />

      {/* Day-Plan Composer Modal */}
      <DayPlanComposerModal
        isOpen={isComposerOpen}
        onClose={() => setIsComposerOpen(false)}
        onPlanCreated={(plan) => {
          setToastNotification({
            message: `Created Day-Plan Proposal '${plan.title}' (${plan.stops.length} stops)`,
            type: 'success',
          });
        }}
      />
    </div>
  );
}
