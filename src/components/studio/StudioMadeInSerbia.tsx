/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Award,
  Calendar,
  Check,
  Clock,
  Link2,
  MapPin,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { Recommendation } from '../../types';
import {
  MADE_IN_SERBIA_COPY,
  MadeInSerbiaOfferStatus,
  MadeInSerbiaProducer,
  MadeInSerbiaRegionId,
  MadeInSerbiaStockist,
  MadeInSerbiaTastingSession,
  MadeInSerbiaVisitPolicy,
} from '../../lib/madeInSerbiaConfig';
import {
  archiveLocalMadeInSerbiaDrafts,
  getMadeInSerbiaProducers,
  hasLocalMadeInSerbiaDrafts,
  resetMadeInSerbiaProducersToBaseline,
  upsertMadeInSerbiaProducer,
} from '../../lib/madeInSerbiaStore';
import {
  fetchStudioMadeInSerbiaOverview,
  reviewStudioMadeInSerbiaCapability,
  reviewStudioMadeInSerbiaProductRole,
  saveStudioMadeInSerbiaOffer,
  saveStudioMadeInSerbiaProductLinks,
  updateStudioMadeInSerbiaOfferStatus,
} from '../../lib/madeInSerbiaService';
import { getOptimizedImageUrl } from '../../utils/assetHelper';
import { MadeInSerbiaCandidateReview } from './MadeInSerbiaCandidateReview';

interface StudioMadeInSerbiaProps {
  customRecommendations?: Recommendation[];
}

const REGION_CHOICES: Array<{ id: Exclude<MadeInSerbiaRegionId, 'all'>; label: string }> = [
  { id: 'vojvodina', label: MADE_IN_SERBIA_COPY.en.regions.vojvodina },
  { id: 'west_serbia', label: MADE_IN_SERBIA_COPY.en.regions.west_serbia },
  { id: 'belgrade', label: MADE_IN_SERBIA_COPY.en.regions.belgrade },
  { id: 'sumadija', label: MADE_IN_SERBIA_COPY.en.regions.sumadija },
  { id: 'east_serbia', label: MADE_IN_SERBIA_COPY.en.regions.east_serbia },
  { id: 'south_serbia', label: MADE_IN_SERBIA_COPY.en.regions.south_serbia },
];

const QUICK_LINK_RECOMMENDATIONS: Array<{ id: string; title: string; region: string }> = [
  { id: '6', title: 'Sremski Karlovci', region: 'Vojvodina' },
  { id: '78', title: 'Fruška Gora E-Bike Wine Routes', region: 'Vojvodina' },
  { id: '156', title: 'Perkov Salaš (Neradin, Fruška Gora)', region: 'Vojvodina' },
  { id: '10', title: 'Rakia Bar Belgrade', region: 'Belgrade' },
  { id: '44', title: 'Sirogojno Open-Air Museum', region: 'Zlatibor' },
  { id: '82', title: 'Horseback Riding on Zlatibor Highlands', region: 'Zlatibor' },
  { id: '30', title: 'Drvengrad (Küstendorf)', region: 'Zlatibor District' },
  { id: '66', title: 'Sirogojno Hand-Knitted Wool', region: 'Zlatibor / Belgrade' },
  { id: '63', title: 'Oplenac Royal Mausoleum & Vineyards', region: 'Šumadija' },
  { id: '67', title: 'Pirot Kilim Weaving', region: 'South Serbia' },
  { id: '107', title: 'Krupaj Spring (Krupajsko Vrelo)', region: 'East Serbia' },
];

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function StudioMadeInSerbia({ customRecommendations = [] }: StudioMadeInSerbiaProps) {
  const [activeTab, setActiveTab] = useState<'editorial' | 'governance' | 'candidates'>('editorial');
  const [producers, setProducers] = useState<MadeInSerbiaProducer[]>(() =>
    getMadeInSerbiaProducers()
  );
  const [selectedId, setSelectedId] = useState<string>(() => producers[0]?.id || '');
  const [draft, setDraft] = useState<MadeInSerbiaProducer | null>(() =>
    producers[0] ? JSON.parse(JSON.stringify(producers[0])) : null
  );
  const [customLinkInput, setCustomLinkInput] = useState('');
  const [saveBanner, setSaveBanner] = useState<string | null>(null);
  const [hasLocalDrafts, setHasLocalDrafts] = useState<boolean>(() =>
    hasLocalMadeInSerbiaDrafts()
  );

  // Supabase Associate Verification & Sessions Governance Tab State
  const [govLoading, setGovLoading] = useState(false);
  const [govError, setGovError] = useState<string | null>(null);
  const [govReadFlag, setGovReadFlag] = useState<boolean>(false);
  const [govCapabilities, setGovCapabilities] = useState<any[]>([]);
  const [govProductRoles, setGovProductRoles] = useState<any[]>([]);
  const [govOffers, setGovOffers] = useState<any[]>([]);
  const [govProducts, setGovProducts] = useState<any[]>([]);
  const [govProductLinks, setGovProductLinks] = useState<any[]>([]);
  const [govAvailableRecs, setGovAvailableRecs] = useState<any[]>([]);
  const [govBusyId, setGovBusyId] = useState<string | null>(null);

  // Supabase Cross-Links & Regional Signature editor state
  const [selectedLinkProductId, setSelectedLinkProductId] = useState('');
  const [selectedLinkSourceIds, setSelectedLinkSourceIds] = useState<string[]>([]);
  const [selectedPrimarySourceId, setSelectedPrimarySourceId] = useState('');
  const [selectedRegionalSig, setSelectedRegionalSig] = useState(false);
  const [linkSearchQuery, setLinkSearchQuery] = useState('');
  const [savingProductLinks, setSavingProductLinks] = useState(false);

  // New Supabase scheduled session creator
  const [newOfferRoleId, setNewOfferRoleId] = useState('');
  const [newOfferDate, setNewOfferDate] = useState(() =>
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [newOfferStartTime, setNewOfferStartTime] = useState('16:00');
  const [newOfferEndTime, setNewOfferEndTime] = useState('17:30');
  const [newOfferVenue, setNewOfferVenue] = useState('');
  const [newOfferCity, setNewOfferCity] = useState('Sremski Karlovci');
  const [newOfferPrice, setNewOfferPrice] = useState('');
  const [newOfferInclusions, setNewOfferInclusions] = useState('');
  const [creatingOffer, setCreatingOffer] = useState(false);

  const hydrateLinkEditorForProduct = useCallback(
    (productId: string, productsList: any[], linksList: any[]) => {
      setSelectedLinkProductId(productId);
      const prod = productsList.find((p) => p.id === productId);
      setSelectedRegionalSig(Boolean(prod?.regional_signature));
      const prodLinks = linksList
        .filter((lk) => lk.product_id === productId && lk.recommendations?.source_id)
        .sort((a, b) => Number(a.display_order || 0) - Number(b.display_order || 0));
      const srcIds = prodLinks.map((lk) => String(lk.recommendations.source_id));
      const primary = prodLinks.find((lk) => lk.is_primary)?.recommendations?.source_id || srcIds[0] || '';
      setSelectedLinkSourceIds(srcIds);
      setSelectedPrimarySourceId(String(primary));
    },
    []
  );

  const loadGovernanceOverview = useCallback(async () => {
    setGovLoading(true);
    setGovError(null);
    const res = await fetchStudioMadeInSerbiaOverview();
    if (!res.success) {
      setGovError(res.error || 'Could not load Supabase Made in Serbia governance overview.');
    } else {
      setGovReadFlag(Boolean(res.supabase_read_enabled));
      setGovCapabilities(res.capabilities || []);
      setGovProductRoles(res.product_roles || []);
      setGovOffers(res.offers || []);
      const prods = res.products || [];
      const links = res.product_links || [];
      setGovProducts(prods);
      setGovProductLinks(links);
      setGovAvailableRecs(res.available_recommendations || []);
      const targetProdId =
        selectedLinkProductId && prods.some((p: any) => p.id === selectedLinkProductId)
          ? selectedLinkProductId
          : prods[0]?.id || '';
      if (targetProdId) {
        hydrateLinkEditorForProduct(targetProdId, prods, links);
      }
    }
    setGovLoading(false);
  }, [hydrateLinkEditorForProduct, selectedLinkProductId]);

  useEffect(() => {
    if (activeTab === 'governance') {
      void loadGovernanceOverview();
    }
  }, [activeTab, loadGovernanceOverview]);

  const verifiedTastingRoles = useMemo(
    () =>
      govProductRoles.filter(
        (r) => r.role === 'tasting_host' && r.verification_status === 'verified'
      ),
    [govProductRoles]
  );

  const linkOptions = useMemo(() => {
    const map = new Map<string, { id: string; title: string; region: string }>();
    for (const item of QUICK_LINK_RECOMMENDATIONS) {
      map.set(item.id, item);
    }
    for (const rec of customRecommendations) {
      if (rec?.id && !map.has(String(rec.id))) {
        map.set(String(rec.id), {
          id: String(rec.id),
          title: rec.title || String(rec.id),
          region: rec.location || 'Serbia',
        });
      }
    }
    return Array.from(map.values());
  }, [customRecommendations]);

  const selectProducer = (producer: MadeInSerbiaProducer) => {
    setSelectedId(producer.id);
    setDraft(JSON.parse(JSON.stringify(producer)));
    setSaveBanner(null);
  };

  const handleCreateProducer = () => {
    const slug = `mis-producer-${Date.now().toString(36)}`;
    const fresh: MadeInSerbiaProducer = {
      id: slug,
      productName: 'New regional product',
      namedMaker: '',
      makerVerified: false,
      originPlace: 'Origin town',
      originRegionId: 'sumadija',
      originRegionLabel: 'Šumadija',
      editorialLead: 'Short understated editorial lead explaining what makes this craft distinct.',
      editorialStory: '',
      heroImage: '/media/made-in-serbia/made_in_serbia_tile.jpg',
      linkedRecommendationIds: [],
      primaryLinkedRecommendationId: '',
      plannerStopDurationMins: 40,
      stockists: [],
      tastingSessions: [],
      deliveryOffers: [],
      travelGuidance: [],
      publicationStatus: 'draft',
      updatedAt: todayIso(),
    };
    const updated = upsertMadeInSerbiaProducer(fresh);
    setProducers(updated);
    setHasLocalDrafts(hasLocalMadeInSerbiaDrafts());
    selectProducer(fresh);
    setSaveBanner('Created new draft producer entry.');
  };

  const handleSave = () => {
    if (!draft) return;
    const updated = upsertMadeInSerbiaProducer({ ...draft, deliveryOffers: [] });
    setProducers(updated);
    setHasLocalDrafts(hasLocalMadeInSerbiaDrafts());
    const persisted = updated.find((p) => p.id === draft.id) || draft;
    setDraft(JSON.parse(JSON.stringify(persisted)));
    setSaveBanner(
      `Saved canonical entry "${draft.productName}". Linked Explore, Detail, and Planner views updated.`
    );
  };

  const handleResetBaseline = () => {
    const baseline = resetMadeInSerbiaProducersToBaseline();
    setProducers(baseline);
    setHasLocalDrafts(hasLocalMadeInSerbiaDrafts());
    if (baseline[0]) {
      selectProducer(baseline[0]);
    }
    setSaveBanner('Restored canonical baseline entries.');
  };

  const handleArchiveLocalDrafts = () => {
    archiveLocalMadeInSerbiaDrafts();
    const refreshed = getMadeInSerbiaProducers();
    setProducers(refreshed);
    setHasLocalDrafts(false);
    if (refreshed[0]) {
      selectProducer(refreshed[0]);
    }
    setSaveBanner('Local browser drafts archived cleanly. Canonical catalog active.');
  };

  const toggleLinkedRecommendation = (recId: string) => {
    if (!draft) return;
    const norm = recId.trim();
    if (!norm) return;
    const exists = draft.linkedRecommendationIds.includes(norm);
    const nextIds = exists
      ? draft.linkedRecommendationIds.filter((id) => id !== norm)
      : [...draft.linkedRecommendationIds, norm];
    const nextPrimary =
      draft.primaryLinkedRecommendationId && nextIds.includes(draft.primaryLinkedRecommendationId)
        ? draft.primaryLinkedRecommendationId
        : nextIds[0] || '';
    setDraft({
      ...draft,
      linkedRecommendationIds: nextIds,
      primaryLinkedRecommendationId: nextPrimary,
    });
  };

  const addStockist = () => {
    if (!draft) return;
    const next: MadeInSerbiaStockist = {
      id: `stk-${Date.now().toString(36)}`,
      venueName: '',
      venueType: 'shop',
      city: 'Belgrade',
      address: '',
      fulfilmentPartnerName: '',
      visitPolicy: 'walk_in',
      notes: '',
      lastVerifiedAt: todayIso(),
      status: 'draft',
      isPreviewFixture: false,
    };
    setDraft({ ...draft, stockists: [...draft.stockists, next] });
  };

  const updateStockist = (idx: number, patch: Partial<MadeInSerbiaStockist>) => {
    if (!draft) return;
    const next = draft.stockists.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    setDraft({ ...draft, stockists: next });
  };

  const removeStockist = (idx: number) => {
    if (!draft) return;
    setDraft({ ...draft, stockists: draft.stockists.filter((_, i) => i !== idx) });
  };

  const addSession = () => {
    if (!draft) return;
    const nextDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    const next: MadeInSerbiaTastingSession = {
      id: `ses-${Date.now().toString(36)}`,
      date: nextDate,
      localTime: '16:00',
      timezone: 'Europe/Belgrade',
      venueName: '',
      venueCity: draft.originPlace,
      hostName: '',
      fulfilmentPartnerName: '',
      languages: ['English', 'Serbian'],
      priceDisplay: '',
      inclusions: '',
      requestDeadline: `${nextDate}T12:00`,
      minGuests: 2,
      maxGuests: 8,
      status: 'draft',
      isPreviewFixture: false,
    };
    setDraft({ ...draft, tastingSessions: [...draft.tastingSessions, next] });
  };

  const updateSession = (idx: number, patch: Partial<MadeInSerbiaTastingSession>) => {
    if (!draft) return;
    const next = draft.tastingSessions.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    setDraft({ ...draft, tastingSessions: next });
  };

  const removeSession = (idx: number) => {
    if (!draft) return;
    setDraft({ ...draft, tastingSessions: draft.tastingSessions.filter((_, i) => i !== idx) });
  };

  const handleReviewCapability = async (
    capabilityId: string,
    newStatus: 'verified' | 'changes_requested' | 'suspended'
  ) => {
    setGovBusyId(capabilityId);
    setGovError(null);
    const res = await reviewStudioMadeInSerbiaCapability({
      capability_id: capabilityId,
      new_status: newStatus,
    });
    setGovBusyId(null);
    if (!res.success) {
      setGovError(res.error || 'Could not update capability verification status.');
      return;
    }
    setSaveBanner(`Capability status updated to "${newStatus}".`);
    await loadGovernanceOverview();
  };

  const handleReviewProductRole = async (
    productRoleId: string,
    newStatus: 'verified' | 'rejected' | 'suspended'
  ) => {
    setGovBusyId(productRoleId);
    setGovError(null);
    const res = await reviewStudioMadeInSerbiaProductRole({
      product_role_id: productRoleId,
      new_status: newStatus,
    });
    setGovBusyId(null);
    if (!res.success) {
      setGovError(res.error || 'Could not update product-role status.');
      return;
    }
    setSaveBanner(`Product-role link updated to "${newStatus}".`);
    await loadGovernanceOverview();
  };

  const handleUpdateSupabaseOfferStatus = async (
    offerId: string,
    status: 'published' | 'full' | 'cancelled' | 'suspended'
  ) => {
    setGovBusyId(offerId);
    setGovError(null);
    const res = await updateStudioMadeInSerbiaOfferStatus(offerId, status);
    setGovBusyId(null);
    if (!res.success) {
      setGovError(res.error || 'Could not update session status.');
      return;
    }
    setSaveBanner(`Tasting session status updated to "${status}".`);
    await loadGovernanceOverview();
  };

  const handleCreateSupabaseOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    const roleRec = verifiedTastingRoles.find((r) => r.id === newOfferRoleId);
    if (!roleRec || !newOfferDate || !newOfferVenue.trim()) {
      setGovError('Select a verified tasting host product-role link, date, and venue name.');
      return;
    }

    setCreatingOffer(true);
    setGovError(null);
    const startsAt = `${newOfferDate}T${newOfferStartTime}:00+01:00`;
    const endsAt = `${newOfferDate}T${newOfferEndTime}:00+01:00`;
    const deadlineDate = new Date(Date.parse(startsAt) - 6 * 3600 * 1000).toISOString();

    const res = await saveStudioMadeInSerbiaOffer({
      product_id: roleRec.product_id,
      partner_id: roleRec.partner_id,
      product_role_id: roleRec.id,
      host_display_name: roleRec.partners?.name || 'Verified Host',
      starts_at: startsAt,
      ends_at: endsAt,
      request_deadline: deadlineDate,
      venue_name: newOfferVenue.trim(),
      venue_city: newOfferCity.trim(),
      indicative_price_display: newOfferPrice.trim(),
      inclusions_en: newOfferInclusions.trim() || null,
      languages: ['English', 'Serbian'],
      min_guests: 2,
      max_guests: 8,
      status: 'published',
    });

    setCreatingOffer(false);
    if (!res.success) {
      setGovError(res.error || 'Could not publish scheduled tasting session.');
      return;
    }
    setNewOfferVenue('');
    setNewOfferPrice('');
    setNewOfferInclusions('');
    setSaveBanner('Published new scheduled tasting session to Supabase SSOT.');
    await loadGovernanceOverview();
  };

  const handleToggleSupabaseProductLink = (sourceId: string) => {
    const exists = selectedLinkSourceIds.includes(sourceId);
    const nextIds = exists
      ? selectedLinkSourceIds.filter((id) => id !== sourceId)
      : [...selectedLinkSourceIds, sourceId];
    setSelectedLinkSourceIds(nextIds);
    if (!nextIds.includes(selectedPrimarySourceId)) {
      setSelectedPrimarySourceId(nextIds[0] || '');
    }
  };

  const handleSaveSupabaseProductLinks = async () => {
    if (!selectedLinkProductId) return;
    setSavingProductLinks(true);
    setGovError(null);
    const res = await saveStudioMadeInSerbiaProductLinks({
      product_id: selectedLinkProductId,
      recommendation_source_ids: selectedLinkSourceIds,
      primary_source_id: selectedPrimarySourceId || selectedLinkSourceIds[0] || '',
      regional_signature: selectedRegionalSig,
    });
    setSavingProductLinks(false);
    if (!res.success) {
      setGovError(res.error || 'Could not save cross-links to Supabase.');
      return;
    }
    setSaveBanner(
      `Saved ${res.linked_count ?? selectedLinkSourceIds.length} bidirectional cross-link(s) and regional signature setting to Supabase SSOT.`
    );
    await loadGovernanceOverview();
  };

  const filteredSupabaseRecs = useMemo(() => {
    const q = linkSearchQuery.trim().toLowerCase();
    const list = govAvailableRecs || [];
    if (!q) return list.slice(0, 30);
    return list
      .filter((r) =>
        `${r.source_id || ''} ${r.title || ''} ${r.location || ''}`.toLowerCase().includes(q)
      )
      .slice(0, 40);
  }, [govAvailableRecs, linkSearchQuery]);

  return (
    <div data-testid="studio-made-in-serbia" className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#DFDAD0] pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#800020] font-bold">
            Canonical Single Source of Truth · Principles 36, 39 &amp; 40
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#2D3025] mt-1">
            Made in Serbia Producers &amp; Associate Governance
          </h1>
          <p className="text-sm text-[#5B584E] mt-1 max-w-2xl">
            Manage canonical regional products once and verify Associate capabilities,
            product-role links, and scheduled tasting sessions independently.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleResetBaseline}
            className="min-h-[44px] px-3.5 rounded-xl border border-[#D8D2C5] bg-white hover:bg-[#F3EFE6] text-xs font-mono font-semibold text-[#45433A] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw size={14} />
            <span>Reset Baseline</span>
          </button>
          <button
            type="button"
            onClick={handleCreateProducer}
            className="min-h-[44px] px-4 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-white text-xs font-mono font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={15} />
            <span>New Producer</span>
          </button>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#EAE5DC] pb-3">
        <button
          type="button"
          data-testid="studio-mis-tab-editorial"
          onClick={() => setActiveTab('editorial')}
          className={`min-h-[44px] px-4 rounded-xl text-xs font-mono font-bold uppercase tracking-wider cursor-pointer transition-colors ${
            activeTab === 'editorial'
              ? 'bg-[#2D3025] text-white'
              : 'bg-white border border-[#D8D2C5] text-[#45433A] hover:border-[#800020]'
          }`}
        >
          Editorial Catalog &amp; Links
        </button>
        <button
          type="button"
          data-testid="studio-mis-tab-governance"
          onClick={() => setActiveTab('governance')}
          className={`min-h-[44px] px-4 rounded-xl text-xs font-mono font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
            activeTab === 'governance'
              ? 'bg-[#800020] text-white'
              : 'bg-white border border-[#D8D2C5] text-[#45433A] hover:border-[#800020]'
          }`}
        >
          <ShieldCheck size={14} />
          <span>Associate Verification &amp; Sessions</span>
        </button>
        <button
          type="button"
          data-testid="studio-mis-tab-candidates"
          onClick={() => setActiveTab('candidates')}
          className={`min-h-[44px] px-4 rounded-xl text-xs font-mono font-bold uppercase tracking-wider cursor-pointer transition-colors ${
            activeTab === 'candidates'
              ? 'bg-[#800020] text-white'
              : 'bg-white border border-[#D8D2C5] text-[#45433A] hover:border-[#800020]'
          }`}
        >
          Candidate Review (18)
        </button>
      </div>

      {/* Local Draft Archive Banner */}
      {hasLocalDrafts && (
        <div
          data-testid="studio-mis-local-draft-banner"
          className="rounded-xl bg-[#FDF4E7] border border-[#E0C08B] px-4 py-3 text-sm text-[#6E450A] flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <Archive size={16} className="shrink-0" />
            <span>
              Local browser drafts are stored for Made in Serbia. Archive them before switching
              production reads to Supabase SSOT.
            </span>
          </div>
          <button
            type="button"
            onClick={handleArchiveLocalDrafts}
            className="min-h-[38px] px-3 rounded-lg bg-[#6E450A] text-white text-xs font-mono font-bold uppercase cursor-pointer"
          >
            Archive Local Drafts
          </button>
        </div>
      )}

      {saveBanner && (
        <div
          data-testid="studio-mis-save-banner"
          className="rounded-xl bg-[#E3EFE5] border border-[#BFD8C4] px-4 py-3 text-sm text-[#1E4620] flex items-center gap-2"
        >
          <Check size={16} className="shrink-0" />
          <span>{saveBanner}</span>
        </div>
      )}

      {activeTab === 'candidates' ? (
        <MadeInSerbiaCandidateReview />
      ) : activeTab === 'governance' ? (
        <div className="space-y-6" data-testid="studio-mis-governance-panel">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E2DDD2] rounded-2xl p-4">
            <div className="space-y-0.5">
              <p className="text-xs font-mono uppercase tracking-wider text-[#6E6C60] font-bold">
                Supabase Read Cutover Flag (`made_in_serbia_supabase_read`)
              </p>
              <p className="text-sm font-semibold text-[#2D3025]">
                {govReadFlag
                  ? 'ENABLED — Visitors read verified Supabase SSOT records'
                  : 'STAGED (false) — Reversible cutover awaiting Gate 5 authorization'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadGovernanceOverview()}
              disabled={govLoading}
              className="min-h-[42px] px-3.5 rounded-xl border border-[#D8D2C5] bg-[#FAF9F5] text-xs font-mono font-semibold text-[#2D3025] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw size={14} className={govLoading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
          </div>

          {govError && (
            <div className="rounded-xl bg-[#800020]/8 border border-[#800020]/30 px-4 py-3 text-sm text-[#800020]">
              {govError}
            </div>
          )}

          {/* A. Associate Capabilities Verification Queue */}
          <section className="bg-white border border-[#E2DDD2] rounded-2xl p-5 space-y-3">
            <h2 className="font-serif text-xl font-bold text-[#2D3025]">
              Associate Capabilities ({govCapabilities.length})
            </h2>
            {govCapabilities.length === 0 ? (
              <p className="text-sm text-[#5B584E]">
                No Associate Made in Serbia capability submissions yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {govCapabilities.map((cap) => (
                  <div
                    key={cap.id}
                    className="p-3.5 rounded-xl bg-[#FAF9F5] border border-[#E2DDD2] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-bold text-[#2D3025]">
                        {cap.partners?.name || cap.partner_id} ·{' '}
                        <span className="font-mono text-xs uppercase text-[#800020]">{cap.role}</span>
                      </p>
                      <p className="text-xs text-[#5B584E]">
                        Status: <strong>{cap.verification_status}</strong>
                        {cap.uses_retail_venue ? ' · Shares retail venue' : ''}
                        {cap.draft_payload?.venue_name
                          ? ` · ${cap.draft_payload.venue_name} (${cap.draft_payload.city || ''})`
                          : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={govBusyId === cap.id}
                        onClick={() => handleReviewCapability(cap.id, 'verified')}
                        className="min-h-[38px] px-3 rounded-lg bg-[#1E4620] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Verify
                      </button>
                      <button
                        type="button"
                        disabled={govBusyId === cap.id}
                        onClick={() => handleReviewCapability(cap.id, 'changes_requested')}
                        className="min-h-[38px] px-3 rounded-lg border border-[#C98A1C] text-[#7A4B00] bg-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Request Changes
                      </button>
                      <button
                        type="button"
                        disabled={govBusyId === cap.id}
                        onClick={() => handleReviewCapability(cap.id, 'suspended')}
                        className="min-h-[38px] px-3 rounded-lg border border-[#800020] text-[#800020] bg-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Suspend
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* B. Independent Product-Role Verification Queue */}
          <section className="bg-white border border-[#E2DDD2] rounded-2xl p-5 space-y-3">
            <h2 className="font-serif text-xl font-bold text-[#2D3025]">
              Independent Product-Role Links ({govProductRoles.length})
            </h2>
            {govProductRoles.length === 0 ? (
              <p className="text-sm text-[#5B584E]">
                No product-role applications submitted yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {govProductRoles.map((rl) => (
                  <div
                    key={rl.id}
                    className="p-3.5 rounded-xl bg-[#FAF9F5] border border-[#E2DDD2] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-bold text-[#2D3025]">
                        {rl.partners?.name || rl.partner_id} →{' '}
                        {rl.made_in_serbia_products?.product_name_en || rl.product_id}
                      </p>
                      <p className="text-xs text-[#5B584E]">
                        Role: <span className="font-mono uppercase">{rl.role}</span> · Status:{' '}
                        <strong>{rl.verification_status}</strong>
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={govBusyId === rl.id}
                        onClick={() => handleReviewProductRole(rl.id, 'verified')}
                        className="min-h-[38px] px-3 rounded-lg bg-[#1E4620] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Verify Link
                      </button>
                      <button
                        type="button"
                        disabled={govBusyId === rl.id}
                        onClick={() => handleReviewProductRole(rl.id, 'rejected')}
                        className="min-h-[38px] px-3 rounded-lg border border-[#D8D2C5] bg-white text-[#45433A] text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={govBusyId === rl.id}
                        onClick={() => handleReviewProductRole(rl.id, 'suspended')}
                        className="min-h-[38px] px-3 rounded-lg border border-[#800020] text-[#800020] bg-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Suspend
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* C. Studio-Published Scheduled Tasting Sessions */}
          <section className="bg-white border border-[#E2DDD2] rounded-2xl p-5 space-y-4">
            <h2 className="font-serif text-xl font-bold text-[#2D3025]">
              Scheduled Tasting Sessions ({govOffers.length})
            </h2>

            {verifiedTastingRoles.length > 0 && (
              <form
                onSubmit={handleCreateSupabaseOffer}
                className="p-4 rounded-xl bg-[#FAF9F5] border border-[#E2DDD2] space-y-3"
              >
                <p className="text-xs font-mono uppercase tracking-wider font-bold text-[#800020]">
                  Publish New Scheduled Session (Verified Tasting Hosts Only)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <select
                    value={newOfferRoleId}
                    onChange={(e) => setNewOfferRoleId(e.target.value)}
                    className="min-h-[40px] px-3 rounded-lg border border-[#D8D2C5] bg-white text-xs"
                  >
                    <option value="">Select verified host + product...</option>
                    {verifiedTastingRoles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.partners?.name} — {r.made_in_serbia_products?.product_name_en}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={newOfferDate}
                    onChange={(e) => setNewOfferDate(e.target.value)}
                    className="min-h-[40px] px-3 rounded-lg border border-[#D8D2C5] bg-white text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="time"
                      value={newOfferStartTime}
                      onChange={(e) => setNewOfferStartTime(e.target.value)}
                      className="min-h-[40px] px-2 rounded-lg border border-[#D8D2C5] bg-white text-xs"
                    />
                    <input
                      type="time"
                      value={newOfferEndTime}
                      onChange={(e) => setNewOfferEndTime(e.target.value)}
                      className="min-h-[40px] px-2 rounded-lg border border-[#D8D2C5] bg-white text-xs"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={newOfferVenue}
                    onChange={(e) => setNewOfferVenue(e.target.value)}
                    placeholder="Exact cellar / tasting venue"
                    className="min-h-[40px] px-3 rounded-lg border border-[#D8D2C5] bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={newOfferCity}
                    onChange={(e) => setNewOfferCity(e.target.value)}
                    placeholder="City"
                    className="min-h-[40px] px-3 rounded-lg border border-[#D8D2C5] bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={newOfferPrice}
                    onChange={(e) => setNewOfferPrice(e.target.value)}
                    placeholder="Indicative price (paid directly to host)"
                    className="min-h-[40px] px-3 rounded-lg border border-[#D8D2C5] bg-white text-xs"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={newOfferInclusions}
                    onChange={(e) => setNewOfferInclusions(e.target.value)}
                    placeholder="Inclusions (e.g. 3 vintages, cellar tour, cheese pairing)"
                    className="flex-1 min-w-[220px] min-h-[40px] px-3 rounded-lg border border-[#D8D2C5] bg-white text-xs"
                  />
                  <button
                    type="submit"
                    disabled={creatingOffer}
                    className="min-h-[40px] px-4 rounded-lg bg-[#800020] text-white text-xs font-mono font-bold uppercase cursor-pointer disabled:opacity-50"
                  >
                    {creatingOffer ? 'Publishing...' : 'Publish Session'}
                  </button>
                </div>
              </form>
            )}

            {govOffers.length === 0 ? (
              <p className="text-sm text-[#5B584E]">No Supabase scheduled sessions created yet.</p>
            ) : (
              <div className="space-y-2.5">
                {govOffers.map((offer) => (
                  <div
                    key={offer.id}
                    className="p-3.5 rounded-xl bg-[#FAF9F5] border border-[#E2DDD2] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-bold text-[#2D3025]">
                        {offer.made_in_serbia_products?.product_name_en || offer.product_id} ·{' '}
                        {offer.partners?.name || offer.host_display_name}
                      </p>
                      <p className="text-xs text-[#5B584E]">
                        {String(offer.starts_at || '').slice(0, 16).replace('T', ' ')} ·{' '}
                        {offer.venue_name}, {offer.venue_city} · Status:{' '}
                        <strong className="uppercase">{offer.status}</strong>
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={govBusyId === offer.id}
                        onClick={() => handleUpdateSupabaseOfferStatus(offer.id, 'full')}
                        className="min-h-[36px] px-3 rounded-lg border border-[#D8D2C5] bg-white text-xs font-semibold cursor-pointer"
                      >
                        Mark Full
                      </button>
                      <button
                        type="button"
                        disabled={govBusyId === offer.id}
                        onClick={() => handleUpdateSupabaseOfferStatus(offer.id, 'cancelled')}
                        className="min-h-[36px] px-3 rounded-lg border border-[#800020] text-[#800020] bg-white text-xs font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={govBusyId === offer.id}
                        onClick={() => handleUpdateSupabaseOfferStatus(offer.id, 'suspended')}
                        className="min-h-[36px] px-3 rounded-lg border border-[#6E6C60] text-[#45433A] bg-white text-xs font-semibold cursor-pointer"
                      >
                        Suspend
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* D. Bidirectional Explore Cross-Links & Regional Signatures (Supabase SSOT) */}
          <section
            data-testid="studio-mis-supabase-crosslinks"
            className="bg-white border border-[#E2DDD2] rounded-2xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl font-bold text-[#2D3025] flex items-center gap-2">
                  <Link2 size={18} className="text-[#800020]" />
                  <span>Supabase Cross-Links &amp; Regional Signatures</span>
                </h2>
                <p className="text-xs text-[#5B584E] mt-0.5">
                  Link each product directly to Explore destinations in Supabase SSOT (Tier 1) and
                  control whether it appears as a capped Tier 2 regional &ldquo;Worth bringing home&rdquo;
                  signature.
                </p>
              </div>
              <button
                type="button"
                disabled={!selectedLinkProductId || savingProductLinks}
                onClick={() => void handleSaveSupabaseProductLinks()}
                className="min-h-[42px] px-4 rounded-xl bg-[#800020] text-white text-xs font-mono font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Save size={14} />
                <span>{savingProductLinks ? 'Saving...' : 'Save Links to Supabase'}</span>
              </button>
            </div>

            {govProducts.length === 0 ? (
              <p className="text-sm text-[#5B584E]">
                No Supabase Made in Serbia products loaded yet.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
                  <select
                    value={selectedLinkProductId}
                    onChange={(e) =>
                      hydrateLinkEditorForProduct(e.target.value, govProducts, govProductLinks)
                    }
                    className="min-h-[44px] px-3 rounded-xl border border-[#D8D2C5] bg-[#FAF9F5] text-sm font-semibold text-[#2D3025]"
                  >
                    {govProducts.map((prod) => (
                      <option key={prod.id} value={prod.id}>
                        {prod.product_name_en} ({prod.slug})
                      </option>
                    ))}
                  </select>

                  <label className="flex items-center gap-2.5 p-3 rounded-xl border border-[#E2DDD2] bg-[#FAF9F5] text-xs text-[#2D3025] cursor-pointer min-h-[44px]">
                    <input
                      type="checkbox"
                      checked={selectedRegionalSig}
                      onChange={(e) => setSelectedRegionalSig(e.target.checked)}
                      className="w-4 h-4 accent-[#800020]"
                    />
                    <span>
                      <strong>Regional Signature (Tier 2):</strong> Show on unlinked destinations in
                      this product&rsquo;s region (max 1 per page)
                    </span>
                  </label>
                </div>

                {/* Currently linked chips */}
                <div className="space-y-1.5">
                  <p className="text-xs font-mono uppercase tracking-wider text-[#6E6C60] font-bold">
                    Linked Destinations ({selectedLinkSourceIds.length}) — click star to set primary
                  </p>
                  {selectedLinkSourceIds.length === 0 ? (
                    <p className="text-xs text-[#5B584E]">No curated destination links selected.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {selectedLinkSourceIds.map((srcId) => {
                        const rec = govAvailableRecs.find((r) => String(r.source_id) === srcId);
                        const isPrimary = selectedPrimarySourceId === srcId;
                        return (
                          <div
                            key={srcId}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs ${
                              isPrimary
                                ? 'bg-[#800020]/10 border-[#800020] text-[#800020] font-semibold'
                                : 'bg-[#FAF9F5] border-[#D8D2C5] text-[#2D3025]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedPrimarySourceId(srcId)}
                              title="Set as primary outing link"
                              className="cursor-pointer"
                            >
                              {isPrimary ? '★' : '☆'}
                            </button>
                            <span>
                              #{srcId} {rec?.title ? `· ${rec.title}` : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleToggleSupabaseProductLink(srcId)}
                              className="ml-1 text-[#6E6C60] hover:text-[#800020] cursor-pointer"
                              aria-label={`Remove link ${srcId}`}
                            >
                              ×
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Search & add recommendations from Supabase */}
                <div className="space-y-2">
                  <input
                    type="text"
                    value={linkSearchQuery}
                    onChange={(e) => setLinkSearchQuery(e.target.value)}
                    placeholder="Search Explore recommendations by ID, title, or region (e.g. Zlatibor, Pirot, 63)..."
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#D8D2C5] bg-white text-sm"
                  />
                  <div className="max-h-56 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-2 rounded-xl border border-[#EAE5DC] bg-[#FAF9F5]">
                    {filteredSupabaseRecs.map((rec) => {
                      const srcId = String(rec.source_id || '');
                      const checked = selectedLinkSourceIds.includes(srcId);
                      return (
                        <button
                          key={rec.id}
                          type="button"
                          onClick={() => handleToggleSupabaseProductLink(srcId)}
                          className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-left text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            checked
                              ? 'bg-[#800020]/8 border-[#800020] text-[#2D3025] font-semibold'
                              : 'bg-white border-[#E2DDD2] text-[#45433A] hover:border-[#800020]/50'
                          }`}
                        >
                          <span className="truncate">
                            <strong>#{srcId}</strong> · {rec.title || 'Untitled'}{' '}
                            {rec.location ? `(${rec.location})` : ''}
                          </span>
                          {checked && <Check size={14} className="shrink-0 text-[#800020]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6 items-start">
          {/* Producer List */}
          <aside className="bg-white border border-[#E2DDD2] rounded-2xl p-3 space-y-2">
            <p className="px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-[#6E6C60] font-bold">
              Canonical Entries ({producers.length})
            </p>
            {producers.map((item) => {
              const isSelected = item.id === selectedId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectProducer(item)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                    isSelected
                      ? 'border-[#800020] bg-[#800020]/[0.05]'
                      : 'border-transparent hover:bg-[#FAF9F5]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-serif text-[16px] font-bold text-[#2D3025] truncate">
                      {item.productName}
                    </span>
                    <span
                      className={`text-[10px] font-mono uppercase px-1.5 py-0.5 rounded font-bold shrink-0 ${
                        item.publicationStatus === 'published'
                          ? 'bg-[#E3EFE5] text-[#1E4620]'
                          : 'bg-[#ECE7DC] text-[#5B584E]'
                      }`}
                    >
                      {item.publicationStatus}
                    </span>
                  </div>
                  <p className="text-xs text-[#5B584E] truncate">
                    {item.originPlace} · {item.originRegionLabel}
                  </p>
                  <p className="text-[11px] font-mono text-[#7A776B]">
                    {item.linkedRecommendationIds.length} links · {item.stockists.length} stockists ·{' '}
                    {item.tastingSessions.length} tastings
                  </p>
                </button>
              );
            })}
          </aside>

          {/* Canonical Producer Editor */}
          {draft && (
            <div className="bg-white border border-[#E2DDD2] rounded-2xl p-5 space-y-6">
              {/* Top Save Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE5DC] pb-4">
                <div className="flex items-center gap-2.5">
                  <Award size={20} className="text-[#800020]" />
                  <div>
                    <h2 className="font-serif text-xl font-bold text-[#2D3025]">
                      {draft.productName}
                    </h2>
                    <p className="text-xs font-mono text-[#6E6C60]">
                      ID: {draft.id} · Updated {draft.updatedAt}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <select
                    value={draft.publicationStatus}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        publicationStatus: e.target.value as 'published' | 'draft',
                      })
                    }
                    aria-label="Publication status"
                    className="min-h-[44px] px-3 rounded-xl border border-[#D8D2C5] bg-[#FAF9F5] text-xs font-mono font-bold uppercase text-[#2D3025]"
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                  </select>
                  <button
                    type="button"
                    data-testid="studio-mis-save-btn"
                    onClick={handleSave}
                    className="min-h-[44px] px-4 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-white text-xs font-mono font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save size={15} />
                    <span>Save Entry</span>
                  </button>
                </div>
              </div>

              {/* 1. Core Story, Origin & Approved Media */}
              <section className="space-y-4">
                <h3 className="font-mono text-xs uppercase tracking-wider font-bold text-[#800020]">
                  1. Producer Identity, Origin &amp; Approved Media
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#2D3025]">Product Name</span>
                    <input
                      type="text"
                      value={draft.productName}
                      onChange={(e) => setDraft({ ...draft, productName: e.target.value })}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D8D2C5] text-sm"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#2D3025]">
                      Place of Production (Actual Origin)
                    </span>
                    <input
                      type="text"
                      value={draft.originPlace}
                      onChange={(e) => setDraft({ ...draft, originPlace: e.target.value })}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D8D2C5] text-sm"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#2D3025]">Region Filter</span>
                    <select
                      value={draft.originRegionId}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          originRegionId: e.target.value as Exclude<MadeInSerbiaRegionId, 'all'>,
                        })
                      }
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D8D2C5] text-sm bg-white"
                    >
                      {REGION_CHOICES.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#2D3025]">
                      Region Display Label
                    </span>
                    <input
                      type="text"
                      value={draft.originRegionLabel}
                      onChange={(e) => setDraft({ ...draft, originRegionLabel: e.target.value })}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D8D2C5] text-sm"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#2D3025]">
                      Named Maker (shown only when verified)
                    </span>
                    <input
                      type="text"
                      value={draft.namedMaker || ''}
                      onChange={(e) => setDraft({ ...draft, namedMaker: e.target.value })}
                      placeholder="Leave blank until confirmed"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D8D2C5] text-sm"
                    />
                  </label>

                  <label className="flex items-center gap-2.5 pt-6 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.makerVerified}
                      onChange={(e) => setDraft({ ...draft, makerVerified: e.target.checked })}
                      className="w-4 h-4 accent-[#800020]"
                    />
                    <span className="text-xs font-semibold text-[#2D3025]">
                      Maker explicitly verified by editor
                    </span>
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#2D3025]">Editorial Lead (Italic)</span>
                  <input
                    type="text"
                    value={draft.editorialLead}
                    onChange={(e) => setDraft({ ...draft, editorialLead: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#D8D2C5] text-sm"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#2D3025]">Editorial Story</span>
                  <textarea
                    rows={3}
                    value={draft.editorialStory}
                    onChange={(e) => setDraft({ ...draft, editorialStory: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] text-sm"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-3 items-center bg-[#FAF9F5] p-3 rounded-xl border border-[#E5E0D4]">
                  <img
                    src={getOptimizedImageUrl(draft.heroImage)}
                    alt={draft.productName}
                    className="w-full aspect-[16/10] object-cover rounded-lg bg-[#ECE8DE]"
                  />
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#2D3025]">
                      Human-Approved Media Path (Principle 40)
                    </span>
                    <input
                      type="text"
                      value={draft.heroImage}
                      onChange={(e) => setDraft({ ...draft, heroImage: e.target.value })}
                      className="w-full min-h-[40px] px-3 rounded-lg border border-[#D8D2C5] bg-white text-xs font-mono"
                    />
                  </label>
                </div>
              </section>

              {/* 2. Bidirectional Recommendation Links */}
              <section className="space-y-3 pt-4 border-t border-[#EAE5DC]">
                <div className="flex items-center gap-2">
                  <Link2 size={16} className="text-[#800020]" />
                  <h3 className="font-mono text-xs uppercase tracking-wider font-bold text-[#800020]">
                    2. Bidirectional Linked Recommendations
                  </h3>
                </div>
                <p className="text-xs text-[#5B584E]">
                  Linking a recommendation here renders the connection on BOTH this producer page and
                  the recommendation detail page.
                </p>

                <div className="flex flex-wrap gap-2">
                  {linkOptions.map((opt) => {
                    const active = draft.linkedRecommendationIds.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleLinkedRecommendation(opt.id)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#800020] text-white border-[#800020]'
                            : 'bg-[#FAF9F5] text-[#2D3025] border-[#D8D2C5] hover:border-[#800020]'
                        }`}
                      >
                        #{opt.id} {opt.title}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={customLinkInput}
                    onChange={(e) => setCustomLinkInput(e.target.value)}
                    placeholder="Add recommendation ID (e.g. 9)"
                    className="min-h-[40px] px-3 rounded-lg border border-[#D8D2C5] text-xs w-56"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (customLinkInput.trim()) {
                        toggleLinkedRecommendation(customLinkInput.trim());
                        setCustomLinkInput('');
                      }
                    }}
                    className="min-h-[40px] px-3 rounded-lg border border-[#800020] text-[#800020] text-xs font-semibold cursor-pointer"
                  >
                    Add Link ID
                  </button>

                  {draft.linkedRecommendationIds.length > 0 && (
                    <label className="ml-auto flex items-center gap-2 text-xs">
                      <span className="font-semibold text-[#2D3025]">Primary Outing:</span>
                      <select
                        value={draft.primaryLinkedRecommendationId || draft.linkedRecommendationIds[0]}
                        onChange={(e) =>
                          setDraft({ ...draft, primaryLinkedRecommendationId: e.target.value })
                        }
                        className="min-h-[38px] px-2.5 rounded-lg border border-[#D8D2C5] bg-white text-xs"
                      >
                        {draft.linkedRecommendationIds.map((id) => {
                          const match = linkOptions.find((o) => o.id === id);
                          return (
                            <option key={id} value={id}>
                              #{id} {match?.title || ''}
                            </option>
                          );
                        })}
                      </select>
                    </label>
                  )}
                </div>
              </section>

              {/* 3. Verified Stockists */}
              <section className="space-y-3 pt-4 border-t border-[#EAE5DC]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MapPin size={16} className="text-[#800020]" />
                    <h3 className="font-mono text-xs uppercase tracking-wider font-bold text-[#800020]">
                      3. Stockists &amp; Tasting Venues ({draft.stockists.length})
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={addStockist}
                    className="min-h-[36px] px-3 rounded-lg border border-[#800020] text-[#800020] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>Add Stockist</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {draft.stockists.map((stockist, idx) => (
                    <div
                      key={stockist.id}
                      className="p-3.5 rounded-xl bg-[#FAF9F5] border border-[#E2DDD2] space-y-2.5"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          value={stockist.venueName}
                          onChange={(e) => updateStockist(idx, { venueName: e.target.value })}
                          placeholder="Venue / Shop name"
                          className="min-h-[38px] px-2.5 rounded-lg border border-[#D8D2C5] bg-white text-xs"
                        />
                        <input
                          type="text"
                          value={stockist.city}
                          onChange={(e) => updateStockist(idx, { city: e.target.value })}
                          placeholder="City (e.g. Belgrade)"
                          className="min-h-[38px] px-2.5 rounded-lg border border-[#D8D2C5] bg-white text-xs"
                        />
                        <input
                          type="text"
                          value={stockist.fulfilmentPartnerName}
                          onChange={(e) =>
                            updateStockist(idx, { fulfilmentPartnerName: e.target.value })
                          }
                          placeholder="Fulfilment / Retail partner (distinct from maker)"
                          className="min-h-[38px] px-2.5 rounded-lg border border-[#D8D2C5] bg-white text-xs"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5 text-xs">
                        <select
                          value={stockist.status}
                          onChange={(e) =>
                            updateStockist(idx, {
                              status: e.target.value as MadeInSerbiaOfferStatus,
                            })
                          }
                          className="min-h-[36px] px-2.5 rounded-lg border border-[#D8D2C5] bg-white font-mono uppercase text-[11px]"
                        >
                          <option value="draft">Draft</option>
                          <option value="published">Published</option>
                          <option value="suspended">Suspended</option>
                          <option value="expired">Expired</option>
                        </select>

                        <select
                          value={stockist.visitPolicy || 'walk_in'}
                          onChange={(e) =>
                            updateStockist(idx, {
                              visitPolicy: e.target.value as MadeInSerbiaVisitPolicy,
                            })
                          }
                          className="min-h-[36px] px-2.5 rounded-lg border border-[#D8D2C5] bg-white text-xs"
                        >
                          <option value="walk_in">Walk-in welcome</option>
                          <option value="appointment_only">By appointment</option>
                          <option value="check_availability">Check availability</option>
                        </select>

                        <label className="inline-flex items-center gap-1.5">
                          <Clock size={13} className="text-[#6E6C60]" />
                          <span>Checked:</span>
                          <input
                            type="date"
                            value={stockist.lastVerifiedAt}
                            onChange={(e) => updateStockist(idx, { lastVerifiedAt: e.target.value })}
                            className="min-h-[34px] px-2 rounded-lg border border-[#D8D2C5] bg-white text-xs"
                          />
                        </label>

                        <button
                          type="button"
                          onClick={() => updateStockist(idx, { lastVerifiedAt: todayIso() })}
                          className="min-h-[34px] px-2.5 rounded-lg bg-white border border-[#D8D2C5] hover:border-[#800020] text-[11px] font-semibold cursor-pointer"
                        >
                          Mark Checked Today
                        </button>

                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(stockist.isPreviewFixture)}
                            onChange={(e) =>
                              updateStockist(idx, { isPreviewFixture: e.target.checked })
                            }
                            className="accent-[#800020]"
                          />
                          <span>Preview fixture</span>
                        </label>

                        <button
                          type="button"
                          onClick={() => removeStockist(idx)}
                          className="ml-auto min-h-[34px] px-2 text-[#800020] hover:bg-[#800020]/10 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 size={13} />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 4. Scheduled Tasting Dates */}
              <section className="space-y-3 pt-4 border-t border-[#EAE5DC]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Calendar size={16} className="text-[#800020]" />
                    <h3 className="font-mono text-xs uppercase tracking-wider font-bold text-[#800020]">
                      4. Confirmed Tasting Sessions ({draft.tastingSessions.length})
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={addSession}
                    className="min-h-[36px] px-3 rounded-lg border border-[#800020] text-[#800020] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>Add Tasting Date</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {draft.tastingSessions.map((session, idx) => (
                    <div
                      key={session.id}
                      className="p-3.5 rounded-xl bg-[#FAF9F5] border border-[#E2DDD2] space-y-2.5"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                        <input
                          type="date"
                          value={session.date}
                          onChange={(e) => updateSession(idx, { date: e.target.value })}
                          className="min-h-[38px] px-2.5 rounded-lg border border-[#D8D2C5] bg-white text-xs"
                        />
                        <input
                          type="time"
                          value={session.localTime}
                          onChange={(e) => updateSession(idx, { localTime: e.target.value })}
                          className="min-h-[38px] px-2.5 rounded-lg border border-[#D8D2C5] bg-white text-xs"
                        />
                        <input
                          type="text"
                          value={session.venueName}
                          onChange={(e) => updateSession(idx, { venueName: e.target.value })}
                          placeholder="Exact venue"
                          className="min-h-[38px] px-2.5 rounded-lg border border-[#D8D2C5] bg-white text-xs"
                        />
                        <input
                          type="text"
                          value={session.fulfilmentPartnerName}
                          onChange={(e) =>
                            updateSession(idx, { fulfilmentPartnerName: e.target.value })
                          }
                          placeholder="Organiser / Fulfilment partner"
                          className="min-h-[38px] px-2.5 rounded-lg border border-[#D8D2C5] bg-white text-xs"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5 text-xs">
                        <select
                          value={session.status}
                          onChange={(e) =>
                            updateSession(idx, {
                              status: e.target.value as MadeInSerbiaOfferStatus,
                            })
                          }
                          className="min-h-[36px] px-2.5 rounded-lg border border-[#D8D2C5] bg-white font-mono uppercase text-[11px]"
                        >
                          <option value="draft">Draft</option>
                          <option value="published">Published</option>
                          <option value="full">Full</option>
                          <option value="cancelled">Cancelled</option>
                          <option value="suspended">Suspended</option>
                          <option value="expired">Expired</option>
                        </select>

                        <input
                          type="text"
                          value={session.priceDisplay || ''}
                          onChange={(e) => updateSession(idx, { priceDisplay: e.target.value })}
                          placeholder="Price / inclusions note"
                          className="min-h-[36px] px-2.5 rounded-lg border border-[#D8D2C5] bg-white text-xs flex-1 min-w-[180px]"
                        />

                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(session.isPreviewFixture)}
                            onChange={(e) =>
                              updateSession(idx, { isPreviewFixture: e.target.checked })
                            }
                            className="accent-[#800020]"
                          />
                          <span>Preview fixture</span>
                        </label>

                        <button
                          type="button"
                          onClick={() => removeSession(idx)}
                          className="ml-auto min-h-[34px] px-2 text-[#800020] hover:bg-[#800020]/10 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 size={13} />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default StudioMadeInSerbia;
