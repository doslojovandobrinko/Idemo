/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  Clock,
  Info,
  MapPin,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Store,
  Wine,
  X,
} from 'lucide-react';
import type {
  MadeInSerbiaV1Role,
  MadeInSerbiaVisitPolicy,
} from '../lib/madeInSerbiaConfig';
import {
  PartnerMisAvailableProduct,
  PartnerMisCapabilityRecord,
  PartnerMisOfferRecord,
  PartnerMisProductRoleRecord,
  fetchPartnerMadeInSerbiaPassport,
  proposePartnerMadeInSerbiaEntry,
  savePartnerMadeInSerbiaCapability,
  savePartnerMadeInSerbiaProductRole,
  updatePartnerMadeInSerbiaOfferStatus,
} from '../lib/madeInSerbiaService';
import { DEFAULT_MADE_IN_SERBIA_PRODUCERS } from '../data/madeInSerbiaProducers';
import { DEFAULT_MADE_IN_MONTENEGRO_PRODUCERS } from '../data/madeInMontenegroProducers';
import { DEFAULT_MADE_IN_CROATIA_PRODUCERS } from '../data/madeInCroatiaProducers';
import { DEFAULT_MADE_IN_HUNGARY_PRODUCERS } from '../data/madeInHungaryProducers';
import { COUNTRY_BY_ID, type CountryId } from '../config/countries';
import { isMadeInProductForCountry } from '../lib/destinationIsolation';

interface PartnerMadeInSerbiaSectionProps {
  isSr: boolean;
  countryId?: CountryId;
  activePassportLang?: string;
  isDemoPartner?: boolean;
  passportLanguages?: string[];
  canonicalRegion?: string;
  passportNoticeWindow?: string;
  onSummaryChange?: (summary: {
    enabledRoles: MadeInSerbiaV1Role[];
    linkedProductsCount: number;
    verifiedCount: number;
    pendingCount: number;
  }) => void;
}

const V1_ROLES: Array<{
  id: MadeInSerbiaV1Role;
  labelEn: string;
  labelSr: string;
  descEn: string;
  descSr: string;
}> = [
  {
    id: 'producer',
    labelEn: 'Producer',
    labelSr: 'Proizvođač',
    descEn: 'You make the product in Serbia.',
    descSr: 'Proizvodite autentičan proizvod u Srbiji.',
  },
  {
    id: 'retail_stockist',
    labelEn: 'Retail stockist',
    labelSr: 'Prodajno mesto / vinoteka',
    descEn: 'Visitors can buy or sample it at your cellar or shop.',
    descSr: 'Posetioci mogu da kupe ili probaju proizvod kod vas.',
  },
  {
    id: 'tasting_host',
    labelEn: 'Tasting host',
    labelSr: 'Domaćin degustacije',
    descEn: 'You host prearranged tastings published with Studio.',
    descSr: 'Organizujete najavljene degustacije u dogovoru sa Studijom.',
  },
];

const VISIT_POLICY_OPTIONS: Array<{
  value: MadeInSerbiaVisitPolicy;
  labelEn: string;
  labelSr: string;
}> = [
  { value: 'walk_in', labelEn: 'Walk-in welcome', labelSr: 'Slobodan ulaz' },
  { value: 'appointment_only', labelEn: 'By appointment', labelSr: 'Uz zakazivanje' },
  {
    value: 'check_availability',
    labelEn: 'Check availability first',
    labelSr: 'Proveriti dostupnost unapred',
  },
];

export const PartnerMadeInSerbiaSection: React.FC<PartnerMadeInSerbiaSectionProps> = ({
  isSr,
  countryId = 'serbia',
  activePassportLang = 'en',
  isDemoPartner = false,
  passportLanguages = [],
  canonicalRegion = '',
  passportNoticeWindow = '',
  onSummaryChange,
}) => {
  const isMontenegro = countryId === 'montenegro';
  const isCroatia = countryId === 'croatia';
  const isHungary = countryId === 'hungary';
  const isHu = (activePassportLang || '').toLowerCase() === 'hu';
  const defaultProducers = isMontenegro
    ? DEFAULT_MADE_IN_MONTENEGRO_PRODUCERS
    : isCroatia
      ? DEFAULT_MADE_IN_CROATIA_PRODUCERS
      : isHungary
        ? DEFAULT_MADE_IN_HUNGARY_PRODUCERS
        : DEFAULT_MADE_IN_SERBIA_PRODUCERS;

  const activeCountryCode = COUNTRY_BY_ID[countryId].countryCode;

  const fallbackAvailableProducts = useMemo<PartnerMisAvailableProduct[]>(
    () =>
      defaultProducers.map((p) => ({
        id: p.dbId || p.id,
        slug: p.id,
        product_name_en: p.productName,
        named_maker: p.makerVerified ? (p.namedMaker || null) : null,
        origin_locality: p.originPlace,
        origin_region_code: p.originRegionId,
        country_code: activeCountryCode,
      })),
    [defaultProducers, activeCountryCode]
  );

  const [loading, setLoading] = useState(!isDemoPartner);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [savingRole, setSavingRole] = useState<string | null>(null);

  const [capabilities, setCapabilities] = useState<PartnerMisCapabilityRecord[]>([]);
  const [productRoles, setProductRoles] = useState<PartnerMisProductRoleRecord[]>([]);
  const [offers, setOffers] = useState<PartnerMisOfferRecord[]>([]);
  const [availableProducts, setAvailableProducts] = useState<PartnerMisAvailableProduct[]>(
    () => fallbackAvailableProducts
  );

  useEffect(() => {
    setAvailableProducts(fallbackAvailableProducts);
    setProductRoles([]);
    setOffers([]);
  }, [fallbackAvailableProducts]);

  // Local editable venue fields for Q3
  const [retailVenueName, setRetailVenueName] = useState('');
  const [retailVenueCity, setRetailVenueCity] = useState('');
  const [retailVenueAddress, setRetailVenueAddress] = useState('');
  const [retailVisitPolicy, setRetailVisitPolicy] =
    useState<MadeInSerbiaVisitPolicy>('walk_in');
  const [retailOpeningNote, setRetailOpeningNote] = useState('');

  const [usesRetailVenueForTasting, setUsesRetailVenueForTasting] = useState(true);
  const [tastingVenueName, setTastingVenueName] = useState('');
  const [tastingVenueCity, setTastingVenueCity] = useState('');
  const [tastingVenueAddress, setTastingVenueAddress] = useState('');

  // Q2 propose missing entry drawer state
  const [showProposalForm, setShowProposalForm] = useState(false);
  const [proposalProductName, setProposalProductName] = useState('');
  const [proposalOriginLocality, setProposalOriginLocality] = useState('');
  const [proposalMakerName, setProposalMakerName] = useState('');
  const [proposalRole, setProposalRole] = useState<MadeInSerbiaV1Role>('retail_stockist');
  const [proposalNotes, setProposalNotes] = useState('');
  const [submittingProposal, setSubmittingProposal] = useState(false);

  // Host session cancellation confirmation
  const [confirmCancelOfferId, setConfirmCancelOfferId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [updatingOfferId, setUpdatingOfferId] = useState<string | null>(null);

  const hydrateFormsFromCapabilities = useCallback((caps: PartnerMisCapabilityRecord[]) => {
    const retailCap = caps.find((c) => c.role === 'retail_stockist');
    if (retailCap) {
      setRetailVenueName(retailCap.draft_payload?.venue_name || '');
      setRetailVenueCity(retailCap.draft_payload?.venue_city || '');
      setRetailVenueAddress(retailCap.draft_payload?.venue_address || '');
      setRetailVisitPolicy(retailCap.draft_payload?.visit_policy || 'walk_in');
      setRetailOpeningNote(retailCap.draft_payload?.opening_note || '');
    }
    const tastingCap = caps.find((c) => c.role === 'tasting_host');
    if (tastingCap) {
      setUsesRetailVenueForTasting(tastingCap.uses_retail_venue !== false);
      setTastingVenueName(tastingCap.draft_payload?.venue_name || '');
      setTastingVenueCity(tastingCap.draft_payload?.venue_city || '');
      setTastingVenueAddress(tastingCap.draft_payload?.venue_address || '');
    }
  }, []);

  const loadPassportData = useCallback(async () => {
    if (isDemoPartner) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const res = await fetchPartnerMadeInSerbiaPassport(activeCountryCode);
    if (!res.success) {
      setError(
        res.error ||
          (isMontenegro
            ? isSr
              ? 'Nije moguće učitati Stvoreno u Crnoj Gori podatke.'
              : 'Could not load Made in Montenegro Passport details.'
            : isCroatia
              ? isSr
                ? 'Nije moguće učitati Stvoreno u Hrvatskoj podatke.'
                : 'Could not load Made in Croatia Passport details.'
              : isHungary
                ? isHu
                  ? 'Nem sikerült betölteni a Készült Magyarországon útlevél adatait.'
                  : isSr
                    ? 'Nije moguće učitati Stvoreno u Mađarskoj podatke.'
                    : 'Could not load Made in Hungary Passport details.'
                : isSr
                  ? 'Nije moguće učitati Stvoreno u Srbiji podatke.'
                  : 'Could not load Made in Serbia Passport details.')
      );
    } else {
      const caps = res.capabilities || [];
      setCapabilities(caps);

      // Strictly filter live products to the selected countryId (zero cross-country leakage in all 4 countries)
      const liveScopedProducts = Array.isArray(res.available_products)
        ? res.available_products.filter((prod) => isMadeInProductForCountry(countryId, prod))
        : [];
      const effectiveProducts =
        liveScopedProducts.length > 0 ? liveScopedProducts : fallbackAvailableProducts;
      setAvailableProducts(effectiveProducts);

      const allowedProductIds = new Set<string>([
        ...effectiveProducts.map((p) => String(p.id)),
        ...fallbackAvailableProducts.map((p) => String(p.id)),
      ]);

      const scopedProductRoles = (res.product_roles || []).filter((pr) => {
        if (allowedProductIds.has(String(pr.product_id))) return true;
        if (pr.made_in_serbia_products) {
          return isMadeInProductForCountry(countryId, pr.made_in_serbia_products);
        }
        return false;
      });
      setProductRoles(scopedProductRoles);

      const scopedOffers = (res.offers || []).filter((offer) => {
        if (allowedProductIds.has(String(offer.product_id))) return true;
        if (offer.made_in_serbia_products) {
          return isMadeInProductForCountry(countryId, offer.made_in_serbia_products);
        }
        return false;
      });
      setOffers(scopedOffers);

      hydrateFormsFromCapabilities(caps);
    }
    setLoading(false);
  }, [
    activeCountryCode,
    countryId,
    fallbackAvailableProducts,
    hydrateFormsFromCapabilities,
    isDemoPartner,
    isMontenegro,
    isCroatia,
    isHungary,
    isHu,
    isSr,
  ]);

  useEffect(() => {
    void loadPassportData();
  }, [loadPassportData]);

  const enabledRoles = useMemo<MadeInSerbiaV1Role[]>(
    () => capabilities.filter((c) => c.is_enabled).map((c) => c.role),
    [capabilities]
  );

  useEffect(() => {
    if (!onSummaryChange) return;
    const uniqueProductIds = new Set(productRoles.map((r) => r.product_id));
    const verifiedCount = productRoles.filter((r) => r.verification_status === 'verified').length;
    const pendingCount = productRoles.filter(
      (r) => r.verification_status === 'pending_review'
    ).length;
    onSummaryChange({
      enabledRoles,
      linkedProductsCount: uniqueProductIds.size,
      verifiedCount,
      pendingCount,
    });
  }, [enabledRoles, onSummaryChange, productRoles]);

  const hasRetail = enabledRoles.includes('retail_stockist');
  const hasTasting = enabledRoles.includes('tasting_host');

  const getCapability = (role: MadeInSerbiaV1Role) => capabilities.find((c) => c.role === role);

  const handleToggleRole = async (role: MadeInSerbiaV1Role) => {
    const existing = getCapability(role);
    const nextEnabled = !(existing?.is_enabled ?? false);

    if (isDemoPartner) {
      const updated: PartnerMisCapabilityRecord = existing
        ? { ...existing, is_enabled: nextEnabled }
        : {
            id: `demo-${role}`,
            partner_id: 'demo',
            role,
            is_enabled: nextEnabled,
            uses_retail_venue: role === 'tasting_host',
            verification_status: 'pending_review',
            draft_payload: {},
            published_payload: {},
          };
      setCapabilities((prev) =>
        existing ? prev.map((c) => (c.role === role ? updated : c)) : [...prev, updated]
      );
      return;
    }

    setSavingRole(role);
    setError(null);
    setStatusMessage(null);
    const res = await savePartnerMadeInSerbiaCapability({
      role,
      is_enabled: nextEnabled,
      uses_retail_venue: role === 'tasting_host' ? usesRetailVenueForTasting : false,
      draft_payload: existing?.draft_payload || {},
      country_code: activeCountryCode,
    });
    setSavingRole(null);

    if (!res.success) {
      setError(res.error || 'Could not update role.');
      return;
    }
    setStatusMessage(
      isSr
        ? 'Uloga sačuvana. Studio nezavisno verifikuje svaku ulogu.'
        : 'Role updated. Studio verifies each role independently.'
    );
    await loadPassportData();
  };

  const handleToggleProductRole = async (productId: string, role: MadeInSerbiaV1Role) => {
    const existing = productRoles.find((r) => r.product_id === productId && r.role === role);
    if (existing?.curator_locked) return;

    if (isDemoPartner) {
      if (existing) {
        setProductRoles((prev) => prev.filter((r) => r.id !== existing.id));
      } else {
        setProductRoles((prev) => [
          ...prev,
          {
            id: `demo-pr-${productId}-${role}`,
            partner_id: 'demo',
            product_id: productId,
            role,
            verification_status: 'pending_review',
            curator_locked: false,
          },
        ]);
      }
      return;
    }

    setSavingRole(`pr-${productId}-${role}`);
    setError(null);
    const res = await savePartnerMadeInSerbiaProductRole({
      product_id: productId,
      role,
      action: existing ? 'remove' : 'upsert',
      country_code: activeCountryCode,
    });
    setSavingRole(null);
    if (!res.success) {
      setError(res.error || 'Could not update product link.');
      return;
    }
    await loadPassportData();
  };

  const handleSaveVenueDetails = async (role: 'retail_stockist' | 'tasting_host') => {
    const draftPayload =
      role === 'retail_stockist'
        ? {
            venue_name: retailVenueName.trim(),
            venue_city: retailVenueCity.trim(),
            venue_address: retailVenueAddress.trim(),
            visit_policy: retailVisitPolicy,
            opening_note: retailOpeningNote.trim(),
          }
        : {
            venue_name: usesRetailVenueForTasting
              ? retailVenueName.trim()
              : tastingVenueName.trim(),
            venue_city: usesRetailVenueForTasting
              ? retailVenueCity.trim()
              : tastingVenueCity.trim(),
            venue_address: usesRetailVenueForTasting
              ? retailVenueAddress.trim()
              : tastingVenueAddress.trim(),
          };

    if (isDemoPartner) {
      setStatusMessage(
        isSr
          ? 'Podaci o lokaciji sačuvani (demo režim).'
          : 'Venue details saved (demo preview).'
      );
      return;
    }

    setSavingRole(`venue-${role}`);
    setError(null);
    setStatusMessage(null);
    const res = await savePartnerMadeInSerbiaCapability({
      role,
      is_enabled: true,
      uses_retail_venue: role === 'tasting_host' ? usesRetailVenueForTasting : false,
      draft_payload: draftPayload,
    });
    setSavingRole(null);

    if (!res.success) {
      setError(res.error || 'Could not save venue details.');
      return;
    }

    if (res.cascaded_tasting_re_review) {
      setStatusMessage(
        isSr
          ? 'Promena prodajne lokacije poslata je na ponovnu proveru zajedno sa degustacijama koje koriste istu lokaciju.'
          : 'Retail venue updated. Because your tasting role shares this venue, both were queued for Studio re-review.'
      );
    } else {
      setStatusMessage(
        isSr
          ? 'Podaci o lokaciji su poslati Studiju na proveru.'
          : 'Venue details saved and queued for Studio review.'
      );
    }
    await loadPassportData();
  };

  const handleSubmitProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proposalProductName.trim() || !proposalOriginLocality.trim()) return;

    if (isDemoPartner) {
      setShowProposalForm(false);
      setStatusMessage(
        isSr
          ? 'Predlog je prosleđen u red za proveru Studija (demo).'
          : 'Entry proposal sent to the Studio review queue (demo).'
      );
      return;
    }

    setSubmittingProposal(true);
    setError(null);
    const res = await proposePartnerMadeInSerbiaEntry({
      product_name: proposalProductName.trim(),
      origin_locality: proposalOriginLocality.trim(),
      maker_name: proposalMakerName.trim() || undefined,
      role: proposalRole,
      notes: proposalNotes.trim() || undefined,
      country_code: activeCountryCode,
    });
    setSubmittingProposal(false);

    if (!res.success) {
      setError(res.error || 'Could not submit missing entry proposal.');
      return;
    }

    setProposalProductName('');
    setProposalOriginLocality('');
    setProposalMakerName('');
    setProposalNotes('');
    setShowProposalForm(false);
    setStatusMessage(
      isSr
        ? 'Predlog je poslat u Studio red za proveru.'
        : 'Missing entry proposal submitted to the IDEMO Studio review queue.'
    );
  };

  const handleHostOfferStatus = async (offerId: string, status: 'full' | 'cancelled') => {
    if (isDemoPartner) return;
    setUpdatingOfferId(offerId);
    setError(null);
    const res = await updatePartnerMadeInSerbiaOfferStatus({
      offer_id: offerId,
      status,
      reason: status === 'cancelled' ? cancelReason.trim() || undefined : undefined,
    });
    setUpdatingOfferId(null);
    setConfirmCancelOfferId(null);
    setCancelReason('');

    if (!res.success) {
      setError(res.error || 'Could not update tasting session status.');
      return;
    }

    if (status === 'cancelled') {
      setStatusMessage(
        isSr
          ? `Termin je otkazan. Otvorene ponude su povučene (${res.withdrawn_unconfirmed_count ?? 0}), a potvrđeni gosti su obavešteni (${res.confirmed_guests_notified ?? 0}).`
          : `Session cancelled. Pending proposals withdrawn (${res.withdrawn_unconfirmed_count ?? 0}) and confirmed guests notified (${res.confirmed_guests_notified ?? 0}).`
      );
    } else {
      setStatusMessage(
        isSr
          ? 'Termin je označen kao popunjen i više ne prima nove zahteve.'
          : 'Session marked full and closed to new requests.'
      );
    }
    await loadPassportData();
  };

  const statusBadge = (status: string) => {
    if (status === 'verified' || status === 'published') {
      return (
        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#3B5740]">
          <ShieldCheck className="w-3.5 h-3.5" />
          {isSr ? 'Verifikovano' : 'Verified'}
        </span>
      );
    }
    if (status === 'pending_review') {
      return (
        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#8A6D3B]">
          <Clock className="w-3.5 h-3.5" />
          {isSr ? 'Čeka Studio proveru' : 'Pending Studio review'}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#2D3025]/65">
        {status}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="p-5 rounded-xl bg-white border border-[#E6E0D6] flex items-center gap-3 text-sm text-[#6E675F]">
        <RefreshCw className="w-4 h-4 animate-spin" />
        <span>
          {isMontenegro
            ? isSr
              ? 'Učitavanje Stvoreno u Crnoj Gori sekcije…'
              : 'Loading Made in Montenegro section…'
            : isCroatia
              ? isSr
                ? 'Učitavanje Stvoreno u Hrvatskoj sekcije…'
                : 'Loading Made in Croatia section…'
              : isHungary
                ? isHu
                  ? 'A Készült Magyarországon szekció betöltése…'
                  : isSr
                    ? 'Učitavanje Stvoreno u Mađarskoj sekcije…'
                    : 'Loading Made in Hungary section…'
                : isSr
                  ? 'Učitavanje Stvoreno u Srbiji sekcije…'
                  : 'Loading Made in Serbia section…'}
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-5 text-left" data-testid="partner-made-in-serbia-section">
      {/* Intro & Studio Governance Note */}
      <div className="p-4 rounded-xl bg-[#FAF8F4] border border-[#E6E0D6] space-y-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#800020]">
          <Sparkles className="w-3.5 h-3.5" />
          <span>
            {isMontenegro
              ? isSr
                ? 'Opciono · Stvoreno u Crnoj Gori'
                : 'Optional · Made in Montenegro'
              : isCroatia
                ? isSr
                  ? 'Opcionalno · Stvoreno u Hrvatskoj'
                  : 'Optional · Made in Croatia'
                : isHungary
                  ? isHu
                    ? 'Opcionális · Készült Magyarországon'
                    : isSr
                      ? 'Opciono · Stvoreno u Mađarskoj'
                      : 'Optional · Made in Hungary'
                  : isSr
                    ? 'Opciono · Stvoreno u Srbiji'
                    : 'Optional · Made in Serbia'}
          </span>
        </div>
        <p className="text-sm text-[#2C2825] leading-relaxed">
          {isMontenegro
            ? isSr
              ? 'Prijavite se ako proizvodite, prodajete ili organizujete degustacije autentičnih crnogorskih proizvoda. IDEMO Studio uređuje javne priče, poreklo i fotografije, a svaku vezu proizvod–uloga verifikuje nezavisno.'
              : 'Complete this optional section if you produce, stock, or host tastings for regional Montenegrin crafts. IDEMO Studio owns public maker attribution, origin copy, and approved photography, and verifies each product–role link independently.'
            : isCroatia
              ? isSr
                ? 'Ispunite ovaj opcionalni odjeljak ako proizvodite, prodajete ili organizirate kušanja autentičnih hrvatskih proizvoda. IDEMO Studio uređuje javne priče, podrijetlo i odobrene fotografije te neovisno potvrđuje svaku vezu proizvod–uloga.'
                : 'Complete this optional section if you produce, stock, or host tastings for regional Croatian crafts. IDEMO Studio owns public maker attribution, origin copy, and approved photography, and verifies each product–role link independently.'
              : isHungary
                ? isHu
                  ? 'Töltse ki ezt az opcionális részt, ha autentikus magyar kézműves vagy borászati termékeket készít, forgalmaz vagy kóstolót tart. Az IDEMO Studio felügyeli a nyilvános leírásokat, eredetmegjelölést és jóváhagyott fotókat, és minden termék–szerepkör kapcsolatot önállóan hitelesít.'
                  : isSr
                    ? 'Prijavite se ako proizvodite, prodajete ili organizujete degustacije autentičnih mađarskih proizvoda. IDEMO Studio uređuje javne priče, poreklo i fotografije, a svaku vezu proizvod–uloga verifikuje nezavisno.'
                    : 'Complete this optional section if you produce, stock, or host tastings for regional Hungarian crafts. IDEMO Studio owns public maker attribution, origin copy, and approved photography, and verifies each product–role link independently.'
                : isSr
                  ? 'Prijavite se ako proizvodite, prodajete ili organizujete degustacije autentičnih srpskih proizvoda. IDEMO Studio uređuje javne priče, poreklo i fotografije, a svaku vezu proizvod–uloga verifikuje nezavisno.'
                  : 'Complete this optional section if you produce, stock, or host tastings for regional Serbian crafts. IDEMO Studio owns public maker attribution, origin copy, and approved photography, and verifies each product–role link independently.'}
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-[#800020]/[0.06] border border-[#800020]/25 text-[13.5px] text-[#800020] flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {statusMessage && (
        <div className="p-3.5 rounded-xl bg-[#5B7058]/10 border border-[#5B7058]/25 text-[13.5px] text-[#2F4733] flex items-start gap-2.5">
          <Check className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* QUESTION 1: What is your role? */}
      <section className="p-5 rounded-2xl bg-white border border-[#2D3025]/12 space-y-3.5">
        <div>
          <h3 className="font-serif text-[18px] font-semibold text-[#2D3025]">
            {isSr ? '1. Koja je vaša uloga?' : '1. What is your role?'}
          </h3>
          <p className="text-[13px] text-[#2D3025]/65 mt-0.5">
            {isSr
              ? 'Možete izabrati jednu ili više uloga. Svaka uloga se odobrava zasebno.'
              : 'Select all that apply. Each role is reviewed and verified independently.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {V1_ROLES.map((roleDef) => {
            const cap = getCapability(roleDef.id);
            const active = Boolean(cap?.is_enabled);
            const busy = savingRole === roleDef.id;
            return (
              <button
                key={roleDef.id}
                type="button"
                disabled={busy}
                onClick={() => void handleToggleRole(roleDef.id)}
                className={`min-h-[44px] p-3.5 rounded-xl border text-left transition-colors ${
                  active
                    ? 'border-[#800020] bg-[#800020]/[0.04]'
                    : 'border-[#E6E0D6] bg-white hover:border-[#C9BFAF]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#1E1C1A]">
                    {isSr ? roleDef.labelSr : roleDef.labelEn}
                  </span>
                  <span
                    className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                      active
                        ? 'bg-[#800020] border-[#800020] text-white'
                        : 'border-[#CFC7BA] bg-white'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" />}
                  </span>
                </div>
                <p className="text-xs text-[#6E675F] mt-1.5 leading-snug">
                  {roleDef.id === 'producer' && isMontenegro
                    ? isSr
                      ? 'Proizvodite autentičan proizvod u Crnoj Gori.'
                      : 'You make the product in Montenegro.'
                    : roleDef.id === 'producer' && isCroatia
                      ? isSr
                        ? 'Proizvodite autentičan proizvod u Hrvatskoj.'
                        : 'You make the product in Croatia.'
                      : roleDef.id === 'producer' && isHungary
                        ? isHu
                          ? 'Magyarországon készíti az autentikus terméket.'
                          : isSr
                            ? 'Proizvodite autentičan proizvod u Mađarskoj.'
                            : 'You make the product in Hungary.'
                        : isSr
                          ? roleDef.descSr
                          : roleDef.descEn}
                </p>
                {active && cap && (
                  <div className="mt-2">{statusBadge(cap.verification_status)}</div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* QUESTION 2: Which makers and products do you work with? */}
      {enabledRoles.length > 0 && (
        <section className="p-5 rounded-2xl bg-white border border-[#2D3025]/12 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-serif text-[18px] font-semibold text-[#2D3025]">
                {isSr
                  ? '2. Sa kojim proizvodima radite?'
                  : '2. Which makers and products do you work with?'}
              </h3>
              <p className="text-[13px] text-[#2D3025]/65 mt-0.5">
                {isSr
                  ? 'Povežite postojeće unose i izaberite važeće uloge po proizvodu.'
                  : 'Link existing entries and select the applicable roles per product.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowProposalForm((v) => !v)}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#2D3025]/20 text-[13px] font-semibold text-[#2D3025] hover:bg-[#FAF9F5] cursor-pointer"
            >
              {showProposalForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>
                {isSr ? 'Predloži novi proizvod' : 'Propose a missing entry'}
              </span>
            </button>
          </div>

          {showProposalForm && (
            <form
              onSubmit={handleSubmitProposal}
              className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#2D3025]/12 space-y-3"
            >
              <div className="text-[13.5px] font-semibold text-[#2D3025]">
                {isSr
                  ? 'Predlog ide u IDEMO Studio red za proveru'
                  : 'Proposals go through the existing Studio review queue'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={proposalProductName}
                  onChange={(e) => setProposalProductName(e.target.value)}
                  placeholder={isSr ? 'Naziv proizvoda (obavezno)' : 'Product name (required)'}
                  className="min-h-[48px] px-3.5 py-2 rounded-xl border border-[#2D3025]/25 bg-white text-[16px] text-[#2D3025] outline-none focus:border-[#800020]"
                />
                <input
                  type="text"
                  required
                  value={proposalOriginLocality}
                  onChange={(e) => setProposalOriginLocality(e.target.value)}
                  placeholder={isSr ? 'Mesto porekla (obavezno)' : 'Origin place (required)'}
                  className="min-h-[48px] px-3.5 py-2 rounded-xl border border-[#2D3025]/25 bg-white text-[16px] text-[#2D3025] outline-none focus:border-[#800020]"
                />
                <input
                  type="text"
                  value={proposalMakerName}
                  onChange={(e) => setProposalMakerName(e.target.value)}
                  placeholder={isSr ? 'Proizvođač (opciono)' : 'Maker name (optional)'}
                  className="min-h-[48px] px-3.5 py-2 rounded-xl border border-[#2D3025]/25 bg-white text-[16px] text-[#2D3025] outline-none focus:border-[#800020]"
                />
                <select
                  value={proposalRole}
                  onChange={(e) => setProposalRole(e.target.value as MadeInSerbiaV1Role)}
                  className="min-h-[48px] px-3.5 py-2 rounded-xl border border-[#2D3025]/25 bg-white text-[16px] text-[#2D3025] outline-none focus:border-[#800020]"
                >
                  {V1_ROLES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {isSr ? r.labelSr : r.labelEn}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                rows={2}
                value={proposalNotes}
                onChange={(e) => setProposalNotes(e.target.value)}
                placeholder={
                  isSr
                    ? 'Kratka napomena za Studio (opciono)'
                    : 'Short context note for Studio verification (optional)'
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#2D3025]/25 bg-white text-[16px] text-[#2D3025] outline-none focus:border-[#800020]"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submittingProposal}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-[#800020] text-white text-xs font-semibold hover:bg-[#660019] disabled:opacity-50"
                >
                  {submittingProposal
                    ? isSr
                      ? 'Slanje…'
                      : 'Submitting…'
                    : isSr
                    ? 'Pošalji Studiju na proveru'
                    : 'Submit to Studio queue'}
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2.5">
            {availableProducts.map((prod) => (
              <div
                key={prod.id}
                className="p-3.5 rounded-xl border border-[#ECE7DE] bg-[#FCFBF9] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-semibold text-[#1E1C1A]">
                    {prod.product_name_en}
                  </div>
                  <div className="text-xs text-[#6E675F]">
                    {prod.origin_locality}
                    {prod.named_maker ? ` · ${prod.named_maker}` : ''}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {enabledRoles.map((role) => {
                    const roleDef = V1_ROLES.find((r) => r.id === role)!;
                    const linked = productRoles.find(
                      (pr) => pr.product_id === prod.id && pr.role === role
                    );
                    const isBusy = savingRole === `pr-${prod.id}-${role}`;
                    return (
                      <button
                        key={role}
                        type="button"
                        disabled={isBusy || Boolean(linked?.curator_locked)}
                        onClick={() => void handleToggleProductRole(prod.id, role)}
                        className={`min-h-[44px] px-3.5 py-1.5 rounded-xl border text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          linked
                            ? linked.verification_status === 'verified'
                              ? 'bg-[#5B7058]/12 border-[#5B7058]/35 text-[#2F4733]'
                              : 'bg-[#9A7B4F]/12 border-[#9A7B4F]/35 text-[#6B5332]'
                            : 'bg-white border-[#2D3025]/20 text-[#2D3025]/80 hover:border-[#800020]'
                        }`}
                      >
                        {linked && <Check className="w-3.5 h-3.5" />}
                        <span>{isSr ? roleDef.labelSr : roleDef.labelEn}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* QUESTION 3: Where can visitors find you? (Only shown for Retail / Tasting roles) */}
      {(hasRetail || hasTasting) && (
        <section className="p-5 rounded-2xl bg-white border border-[#2D3025]/12 space-y-4">
          <div>
            <h3 className="font-serif text-[18px] font-semibold text-[#2D3025]">
              {isSr
                ? '3. Gde posetioci mogu da vas pronađu?'
                : '3. Where can visitors find you?'}
            </h3>
            <p className="text-[13px] text-[#2D3025]/65 mt-0.5">
              {isSr
                ? 'Jezici, region i najava se automatski preuzimaju iz vašeg Pasoša.'
                : 'Your Passport identity, languages, region, and notice window are reused automatically.'}
            </p>
          </div>

          {/* Reused Passport Fields (read-only summary) */}
          <div className="p-3.5 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/10 text-[13px] text-[#2D3025]/75 flex flex-wrap gap-x-4 gap-y-1">
            <span>
              <strong>{isSr ? 'Region:' : 'Region:'}</strong> {canonicalRegion || '—'}
            </span>
            <span>
              <strong>{isSr ? 'Jezici:' : 'Languages:'}</strong>{' '}
              {passportLanguages.length > 0 ? passportLanguages.join(', ') : '—'}
            </span>
            <span>
              <strong>{isSr ? 'Najava:' : 'Notice:'}</strong> {passportNoticeWindow || '—'}
            </span>
          </div>

          {/* Retail Stockist Venue */}
          {hasRetail && (
            <div className="p-4 rounded-2xl border border-[#2D3025]/12 bg-[#FAF9F5]/60 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#2D3025]">
                  <Store className="w-4 h-4 text-[#800020]" />
                  <span>{isSr ? 'Prodajno mesto / podrum' : 'Retail stockist venue'}</span>
                </div>
                {getCapability('retail_stockist') &&
                  statusBadge(getCapability('retail_stockist')!.verification_status)}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={retailVenueName}
                  onChange={(e) => setRetailVenueName(e.target.value)}
                  placeholder={isSr ? 'Naziv prodajnog mesta / podruma' : 'Venue or cellar name'}
                  className="min-h-[48px] px-3.5 py-2 rounded-xl border border-[#2D3025]/25 bg-white text-[16px] text-[#2D3025] outline-none focus:border-[#800020]"
                />
                <input
                  type="text"
                  value={retailVenueCity}
                  onChange={(e) => setRetailVenueCity(e.target.value)}
                  placeholder={isSr ? 'Grad ili mesto' : 'City or village'}
                  className="min-h-[48px] px-3.5 py-2 rounded-xl border border-[#2D3025]/25 bg-white text-[16px] text-[#2D3025] outline-none focus:border-[#800020]"
                />
                <input
                  type="text"
                  value={retailVenueAddress}
                  onChange={(e) => setRetailVenueAddress(e.target.value)}
                  placeholder={isSr ? 'Adresa (opciono)' : 'Street address (optional)'}
                  className="min-h-[48px] px-3.5 py-2 rounded-xl border border-[#2D3025]/25 bg-white text-[16px] text-[#2D3025] outline-none focus:border-[#800020]"
                />
                <select
                  value={retailVisitPolicy}
                  onChange={(e) =>
                    setRetailVisitPolicy(e.target.value as MadeInSerbiaVisitPolicy)
                  }
                  className="min-h-[48px] px-3.5 py-2 rounded-xl border border-[#2D3025]/25 text-[16px] text-[#2D3025] bg-white outline-none focus:border-[#800020]"
                >
                  {VISIT_POLICY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {isSr ? opt.labelSr : opt.labelEn}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                value={retailOpeningNote}
                onChange={(e) => setRetailOpeningNote(e.target.value)}
                placeholder={
                  isSr
                    ? 'Radno vreme ili kratka napomena za posetu (npr. Uto–Ned 10–18h)'
                    : 'Opening hours or visit note (e.g., Tue–Sun 10:00–18:00)'
                }
                className="w-full min-h-[48px] px-3.5 py-2 rounded-xl border border-[#2D3025]/25 bg-white text-[16px] text-[#2D3025] outline-none focus:border-[#800020]"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={savingRole === 'venue-retail_stockist'}
                  onClick={() => void handleSaveVenueDetails('retail_stockist')}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-[#1E1C1A] text-white text-xs font-semibold hover:bg-[#33302D] disabled:opacity-50"
                >
                  {isSr ? 'Sačuvaj prodajnu lokaciju' : 'Save retail venue'}
                </button>
              </div>
            </div>
          )}

          {/* Tasting Host Venue (Reuses retail venue by default) */}
          {hasTasting && (
            <div className="p-4 rounded-xl border border-[#ECE7DE] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2C2825]">
                  <Wine className="w-3.5 h-3.5 text-[#800020]" />
                  <span>{isSr ? 'Lokacija degustacije' : 'Tasting venue'}</span>
                </div>
                {getCapability('tasting_host') &&
                  statusBadge(getCapability('tasting_host')!.verification_status)}
              </div>

              {hasRetail && (
                <label className="flex items-start gap-2.5 text-sm text-[#2C2825] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={usesRetailVenueForTasting}
                    onChange={(e) => setUsesRetailVenueForTasting(e.target.checked)}
                    className="mt-1 h-4 w-4 accent-[#800020]"
                  />
                  <span>
                    {isSr
                      ? 'Koristi istu lokaciju kao prodajno mesto (promena prodajne lokacije ponovo proverava oba).'
                      : 'Reuse my retail venue by default (changes to a shared venue trigger Studio re-review for both).'}
                  </span>
                </label>
              )}

              {(!hasRetail || !usesRetailVenueForTasting) && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={tastingVenueName}
                    onChange={(e) => setTastingVenueName(e.target.value)}
                    placeholder={isSr ? 'Naziv prostora za degustaciju' : 'Tasting venue name'}
                    className="min-h-[48px] px-3.5 py-2 rounded-xl border border-[#2D3025]/25 bg-white text-[16px] text-[#2D3025] outline-none focus:border-[#800020]"
                  />
                  <input
                    type="text"
                    value={tastingVenueCity}
                    onChange={(e) => setTastingVenueCity(e.target.value)}
                    placeholder={isSr ? 'Grad ili mesto' : 'City or village'}
                    className="min-h-[48px] px-3.5 py-2 rounded-xl border border-[#2D3025]/25 bg-white text-[16px] text-[#2D3025] outline-none focus:border-[#800020]"
                  />
                  <input
                    type="text"
                    value={tastingVenueAddress}
                    onChange={(e) => setTastingVenueAddress(e.target.value)}
                    placeholder={isSr ? 'Adresa (opciono)' : 'Address (optional)'}
                    className="min-h-[48px] px-3.5 py-2 rounded-xl border border-[#2D3025]/25 bg-white text-[16px] text-[#2D3025] outline-none focus:border-[#800020]"
                  />
                </div>
              )}

              <div className="flex items-start gap-2 text-xs text-[#6E675F] bg-[#FAF8F4] p-2.5 rounded-lg">
                <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#800020]" />
                <span>
                  {isSr
                    ? 'Datume, cene i uslove degustacija unosi Studio uz vašu saglasnost. Vi upravljate dostupnošću termina ispod.'
                    : 'Prearranged tasting dates, prices, and terms are published with Studio agreement. Keep dates and quotes outside the Passport.'}
                </span>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={savingRole === 'venue-tasting_host'}
                  onClick={() => void handleSaveVenueDetails('tasting_host')}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-[#1E1C1A] text-white text-xs font-semibold hover:bg-[#33302D] disabled:opacity-50"
                >
                  {isSr ? 'Sačuvaj lokaciju degustacije' : 'Save tasting venue'}
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* HOST SCHEDULED TASTINGS — Pilot Availability Controls (Mark Full / Cancel) */}
      {hasTasting && offers.length > 0 && (
        <section className="p-5 rounded-xl bg-white border border-[#E6E0D6] space-y-3.5">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#800020]" />
            <h3 className="text-sm font-bold text-[#1E1C1A]">
              {isSr
                ? 'Objavljeni termini degustacija'
                : 'Published tasting sessions'}
            </h3>
          </div>

          <div className="space-y-3">
            {offers.map((offer) => {
              const isOpen = offer.status === 'published';
              const isCancellingThis = confirmCancelOfferId === offer.id;
              return (
                <div
                  key={offer.id}
                  className="p-3.5 rounded-xl border border-[#ECE7DE] bg-[#FCFBF9] space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-[#1E1C1A]">
                        {offer.made_in_serbia_products?.product_name_en || 'Scheduled tasting'}
                      </div>
                      <div className="text-xs text-[#6E675F] flex items-center gap-1.5 mt-0.5">
                        <MapPin className="w-3 h-3" />
                        <span>
                          {offer.venue_name}, {offer.venue_city} ·{' '}
                          {new Date(offer.starts_at).toLocaleString()}
                        </span>
                      </div>
                    </div>
                    {statusBadge(offer.status)}
                  </div>

                  {isOpen && !isCancellingThis && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        disabled={updatingOfferId === offer.id}
                        onClick={() => void handleHostOfferStatus(offer.id, 'full')}
                        className="min-h-[44px] px-3.5 py-2 rounded-lg border border-[#D8D1C5] bg-white text-xs font-semibold text-[#2C2825] hover:bg-[#FAF8F4]"
                      >
                        {isSr ? 'Označi kao popunjeno' : 'Mark full'}
                      </button>
                      <button
                        type="button"
                        disabled={updatingOfferId === offer.id}
                        onClick={() => setConfirmCancelOfferId(offer.id)}
                        className="min-h-[44px] px-3.5 py-2 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-red-800 hover:bg-red-100"
                      >
                        {isSr ? 'Otkaži termin' : 'Cancel session'}
                      </button>
                    </div>
                  )}

                  {isCancellingThis && (
                    <div className="p-3 rounded-lg bg-red-50 border border-red-200 space-y-2.5">
                      <p className="text-xs text-red-900">
                        {isSr
                          ? 'Otkazivanjem termina povlače se sve nepotvrđene ponude i obaveštavaju već potvrđeni gosti.'
                          : 'Cancelling withdraws all unconfirmed proposals so they cannot be confirmed and notifies any already-confirmed guests.'}
                      </p>
                      <input
                        type="text"
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder={
                          isSr
                            ? 'Kratak razlog otkazivanja (opciono)'
                            : 'Short cancellation reason (optional)'
                        }
                        className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-red-200 bg-white text-xs"
                      />
                      <div className="flex flex-wrap gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmCancelOfferId(null);
                            setCancelReason('');
                          }}
                          className="min-h-[44px] px-3 py-1.5 rounded-lg border border-[#D8D1C5] bg-white text-xs font-semibold"
                        >
                          {isSr ? 'Odustani' : 'Keep session'}
                        </button>
                        <button
                          type="button"
                          disabled={updatingOfferId === offer.id}
                          onClick={() => void handleHostOfferStatus(offer.id, 'cancelled')}
                          className="min-h-[44px] px-3.5 py-1.5 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800"
                        >
                          {isSr ? 'Potvrdi otkazivanje' : 'Confirm cancellation'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
