import React, { useState, useEffect, useRef } from 'react';
import type { CountryIsoCode } from '../../config/countries';
import { 
  X, 
  Save, 
  CheckCircle2, 
  AlertTriangle, 
  Building2, 
  Mail, 
  Phone, 
  Globe, 
  ShieldCheck, 
  QrCode, 
  MapPin, 
  Award, 
  Bell, 
  FileText, 
  Layers,
  Check,
  User,
  Link as LinkIcon,
  Compass,
  Lock,
  Power,
  Trash2,
  RefreshCw
} from 'lucide-react';
import { Partner } from '../../types';
import { calculatePartnerReadiness } from './utils/scoring';
import { 
  getPartnerLifecycleState, 
  savePartnerProfile, 
  verifyPartnerAction, 
  activatePartnerAction, 
  enableConciergeRoutingAction, 
  disableConciergeRoutingAction, 
  suspendPartnerAction, 
  retirePartnerAction, 
  reactivatePartnerAction 
} from '../../lib/partnerLifecycleService';
import { provisionPartnerInStudio, persistPartnerLifecycleToServer, PartnerDirectoryLifecycleAction } from '../../lib/partnerService';
import { generateOnboardingIdempotencyKey } from '../../lib/partnerOnboardingState';
import {
  fetchAdminPartnerPrivileges,
  togglePartnerPrivilegePermissionAdmin,
} from '../../lib/partnerPrivilegesApi';
import {
  fetchAdminPrivateEscapes,
  togglePartnerPrivateEscapesPermissionAdmin,
} from '../../lib/privateEscapesApi';
import {
  getDemoHospitalityState,
  isUno1PrivateEscapesDemoActive,
} from '../../lib/privateEscapesDemoAdapter';
import { StudioCapabilityPanel } from './StudioCapabilityPanel';
import { safeStorage } from '../../lib/safeStorage';

export type PartnerLifecycleStage = 'Candidate' | 'Verification' | 'Approved' | 'Active' | 'Suspended' | 'Archived';

interface PartnerEditorModalProps {
  initialPartner?: Partner | null;
  activeCountryCode?: CountryIsoCode;
  isOpen: boolean;
  onClose: () => void;
  onSave: (partner: Partner, stage: PartnerLifecycleStage) => void;
}

const SERBIA_SERVICE_AREA_OPTIONS = [
  'Belgrade',
  'Novi Sad & Fruška Gora',
  'Zlatibor & Tara',
  'Niš & Southern Serbia',
  'Šumadija & Central Serbia',
  'Vojvodina & Subotica',
  'Eastern Serbia & Iron Gate',
  'Kopaonik & Raška Region'
];

const MONTENEGRO_SERVICE_AREA_OPTIONS = [
  'Boka Bay & Kotor',
  'Budva & Coastal Riviera',
  'Lovćen & Cetinje',
  'Durmitor & Tara North',
  'Skadar Lake & Podgorica',
  'Ulcinj & Bar Coast',
  'All of Montenegro'
];

const SERBIA_LANGUAGE_OPTIONS = [
  'English',
  'Serbian',
  'German',
  'Russian',
  'Chinese',
  'Italian',
  'French',
  'Spanish'
];

const MONTENEGRO_LANGUAGE_OPTIONS = [
  'English',
  'Montenegrin',
  'German',
  'Russian',
  'Italian',
  'French',
  'Spanish',
  'Chinese'
];

const CATEGORY_OPTIONS = [
  'Tourist Guide',
  'Gastronomy & Fine Dining',
  'Craft Wine & Winery',
  'Ethno Heritage & Stays',
  'Private Transport & Transfers',
  'Cultural Center & Museum',
  'Artisanal Crafts & Workshop'
];

export function PartnerEditorModal({
  initialPartner,
  activeCountryCode = 'RS',
  isOpen,
  onClose,
  onSave
}: PartnerEditorModalProps) {
  const isEditing = !!initialPartner;
  const effectiveCountryCode: CountryIsoCode =
    (initialPartner?.countryCode as CountryIsoCode | undefined) || activeCountryCode;
  const isMontenegro = effectiveCountryCode === 'ME';
  const serviceAreaOptions = isMontenegro
    ? MONTENEGRO_SERVICE_AREA_OPTIONS
    : SERBIA_SERVICE_AREA_OPTIONS;
  const languageOptions = isMontenegro
    ? MONTENEGRO_LANGUAGE_OPTIONS
    : SERBIA_LANGUAGE_OPTIONS;

  const [form, setForm] = useState<Partial<Partner>>({
    id: isMontenegro
      ? `P-ME-${Math.floor(100 + Math.random() * 900)}`
      : `P-${Math.floor(100 + Math.random() * 900)}`,
    countryCode: effectiveCountryCode,
    nameEn: '',
    nameSr: '',
    nameZh: '',
    category: 'Tourist Guide',
    partnerType: 'Individual',
    candidateType: 'Individual',
    operationalRole: 'Concierge / Service Partner Candidate',
    verificationStatus: 'unverified',
    lastVerified: new Date().toISOString().split('T')[0],
    verificationDetails: 'Awaiting manual editorial verification.',
    routingRole: 'Pending Admin verification before concierge routing',
    conciergeRoutingEligible: 'No',
    directContactAvailable: 'Yes',
    phone: '',
    whatsApp: '',
    email: '',
    website: '',
    directBookingPhone: '',
    directBookingWhatsApp: '',
    directBookingEmail: '',
    directBookingUrl: '',
    directBookingNotes: '',
    expertise: [],
    linkedRecommendations: []
  });

  const [lifecycleStage, setLifecycleStage] = useState<PartnerLifecycleStage>('Candidate');
  const [selectedServiceAreas, setSelectedServiceAreas] = useState<string[]>([
    isMontenegro ? 'Boka Bay & Kotor' : 'Belgrade',
  ]);
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(
    isMontenegro ? ['English', 'Montenegrin'] : ['English', 'Serbian']
  );
  const [notificationChannel, setNotificationChannel] = useState<'Email' | 'WhatsApp' | 'SMS' | 'Webhook'>('Email');
  const [notificationFrequency, setNotificationFrequency] = useState<'Immediate' | 'Daily Digest'>('Immediate');
  const [expertiseInput, setExpertiseInput] = useState<string>('');
  const [linkedRecsInput, setLinkedRecsInput] = useState<string>('');
  const [publicCodeInput, setPublicCodeInput] = useState<string>('');
  const [initialPinInput, setInitialPinInput] = useState<string>('');
  const provisionIdempotencyKeyRef = useRef<string>(generateOnboardingIdempotencyKey());
  const [activeTab, setActiveTab] = useState<'info' | 'contact' | 'routing' | 'governance'>('info');
  const [syncFeedback, setSyncFeedback] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [isSyncingRemote, setIsSyncingRemote] = useState<boolean>(false);
  const [isTogglingPrivileges, setIsTogglingPrivileges] = useState<boolean>(false);
  const [isTogglingPrivateEscapes, setIsTogglingPrivateEscapes] = useState<boolean>(false);
  const [isHydratingPermissions, setIsHydratingPermissions] = useState<boolean>(false);
  const [privilegesError, setPrivilegesError] = useState<string | null>(null);
  const [privateEscapesError, setPrivateEscapesError] = useState<string | null>(null);

  useEffect(() => {
    setSyncFeedback(null);
    setPrivilegesError(null);
    setPrivateEscapesError(null);
    setIsSyncingRemote(false);
    if (initialPartner) {
      const demoUno1Active =
        import.meta.env.DEV &&
        isUno1PrivateEscapesDemoActive(initialPartner.publicCode || initialPartner.id, effectiveCountryCode);
      setForm({
        ...initialPartner,
        countryCode: initialPartner.countryCode || effectiveCountryCode,
        ...(import.meta.env.DEV && demoUno1Active
          ? { canPublishPrivateEscapes: getDemoHospitalityState().canPublishPrivateEscapes }
          : {}),
      });
      const st = getPartnerLifecycleState(initialPartner);
      setLifecycleStage(st.stage);
      if (Array.isArray(initialPartner.serviceAreas) && initialPartner.serviceAreas.length > 0) {
        setSelectedServiceAreas(initialPartner.serviceAreas);
      } else {
        setSelectedServiceAreas([isMontenegro ? 'Boka Bay & Kotor' : 'Belgrade']);
      }
      if (Array.isArray(initialPartner.languages) && initialPartner.languages.length > 0) {
        setSelectedLanguages(initialPartner.languages);
      } else {
        setSelectedLanguages(isMontenegro ? ['English', 'Montenegrin'] : ['English', 'Serbian']);
      }
      setExpertiseInput((initialPartner.expertise || []).join('\n'));
      setLinkedRecsInput((initialPartner.linkedRecommendations || []).join('\n'));
    } else {
      const newId = isMontenegro
        ? `P-ME-${Math.floor(100 + Math.random() * 900)}`
        : `P-${Math.floor(100 + Math.random() * 900)}`;
      const defaultRecExample = isMontenegro
        ? 'Perast & Our Lady of the Rocks'
        : 'Belgrade Fortress & Kalemegdan Park';
      setForm({
        id: newId,
        countryCode: effectiveCountryCode,
        nameEn: '',
        nameSr: '',
        nameZh: '',
        category: 'Tourist Guide',
        partnerType: 'Individual',
        candidateType: 'Individual',
        operationalRole: 'Concierge / Service Partner Candidate',
        verificationStatus: 'unverified',
        stage: 'Candidate',
        status: 'invited',
        conciergeRoutingEligible: 'No',
        directContactAvailable: 'Yes',
        locationEn: isMontenegro ? 'Boka Bay & Kotor' : 'Belgrade',
        locationSr: isMontenegro ? 'Boka Kotorska i Kotor' : 'Beograd',
        phone: '',
        whatsApp: '',
        email: '',
        website: '',
        directBookingPhone: '',
        directBookingWhatsApp: '',
        directBookingEmail: '',
        directBookingUrl: '',
        directBookingNotes: '',
        expertise: ['Licensed tourist guide service'],
        linkedRecommendations: [defaultRecExample]
      });
      setSelectedServiceAreas([isMontenegro ? 'Boka Bay & Kotor' : 'Belgrade']);
      setSelectedLanguages(isMontenegro ? ['English', 'Montenegrin'] : ['English', 'Serbian']);
      setLifecycleStage('Candidate');
      setExpertiseInput('Licensed tourist guide service');
      setLinkedRecsInput(defaultRecExample);
      setPublicCodeInput('');
      setInitialPinInput('');
      provisionIdempotencyKeyRef.current = generateOnboardingIdempotencyKey();
    }
  }, [initialPartner, isOpen, effectiveCountryCode, isMontenegro]);

  // Hydrate authoritative Supabase partner permission flags on modal open / refresh across all countries
  useEffect(() => {
    if (!isOpen || !initialPartner) {
      setIsHydratingPermissions(false);
      return;
    }

    let cancelled = false;
    const partnerIdNorm = String(initialPartner.id || '').trim().toLowerCase();
    const publicCodeNorm = String(initialPartner.publicCode || initialPartner.id || '').trim().toLowerCase();
    const demoUno1Active =
      import.meta.env.DEV &&
      isUno1PrivateEscapesDemoActive(initialPartner.publicCode || initialPartner.id, effectiveCountryCode);

    const matchesPartner = (row: { id?: string | null; public_code?: string | null }) => {
      const rowId = String(row.id || '').trim().toLowerCase();
      const rowCode = String(row.public_code || '').trim().toLowerCase();
      return (
        (partnerIdNorm && (rowId === partnerIdNorm || rowCode === partnerIdNorm)) ||
        (publicCodeNorm && (rowId === publicCodeNorm || rowCode === publicCodeNorm))
      );
    };

    const hydratePermissions = async () => {
      setIsHydratingPermissions(true);
      try {
        const [privRes, peRes] = await Promise.all([
          fetchAdminPartnerPrivileges(effectiveCountryCode),
          demoUno1Active ? Promise.resolve(null) : fetchAdminPrivateEscapes(effectiveCountryCode),
        ]);
        if (cancelled) return;

        let nextPriv: boolean | undefined;
        let nextPe: boolean | undefined;

        if (privRes.success) {
          const matchedPriv = privRes.partners.find(matchesPartner);
          if (matchedPriv) {
            nextPriv = Boolean(matchedPriv.can_publish_privileges);
          }
        }

        if (peRes && peRes.success) {
          const matchedPe = peRes.partners.find(matchesPartner);
          if (matchedPe) {
            nextPe = Boolean(matchedPe.can_publish_private_escapes);
          }
        }

        if (typeof nextPriv === 'boolean' || typeof nextPe === 'boolean') {
          setForm((prev) => {
            const updated: Partial<Partner> = {
              ...prev,
              ...(typeof nextPriv === 'boolean' ? { canPublishPrivileges: nextPriv } : {}),
              ...(typeof nextPe === 'boolean' ? { canPublishPrivateEscapes: nextPe } : {}),
            };
            const changed =
              (typeof nextPriv === 'boolean' && prev.canPublishPrivileges !== nextPriv) ||
              (typeof nextPe === 'boolean' && prev.canPublishPrivateEscapes !== nextPe);
            if (changed && updated.id) {
              savePartnerProfile(updated as Partner);
            }
            return updated;
          });
        }
      } finally {
        if (!cancelled) {
          setIsHydratingPermissions(false);
        }
      }
    };

    void hydratePermissions();
    return () => {
      cancelled = true;
    };
  }, [isOpen, initialPartner?.id, initialPartner?.publicCode, effectiveCountryCode]);

  if (!isOpen) return null;

  // Readiness Scoring & Validation
  const currentPartnerState: Partial<Partner> = {
    ...form,
    expertise: expertiseInput.split('\n').filter(e => e.trim().length > 0),
    linkedRecommendations: linkedRecsInput.split('\n').filter(l => l.trim().length > 0)
  };

  const lifecycleState = getPartnerLifecycleState(currentPartnerState);
  const readiness = calculatePartnerReadiness(currentPartnerState, lifecycleState.stage);
  const warnings = readiness.missingItems;

  const toggleServiceArea = (area: string) => {
    setSelectedServiceAreas(prev => 
      prev.includes(area) ? prev.filter(a => a !== area) : [...prev, area]
    );
  };

  const toggleLanguage = (lang: string) => {
    setSelectedLanguages(prev => 
      prev.includes(lang) ? prev.filter(l => l !== lang) : [...prev, lang]
    );
  };

  const syncLifecycleAction = async (
    partnerId: string,
    action: PartnerDirectoryLifecycleAction,
    note?: string,
    successLabel?: string
  ) => {
    setIsSyncingRemote(true);
    setSyncFeedback(null);
    try {
      const res = await persistPartnerLifecycleToServer(partnerId, action, { note });
      if (!res.success) {
        setSyncFeedback({
          type: 'error',
          text: `Updated locally, but Supabase sync failed (${res.error || 'ERROR'}): ${res.message || 'Check database migration and Studio session.'}`,
        });
      } else if (!res.skippedLocalOnly) {
        setSyncFeedback({
          type: 'success',
          text: successLabel || 'Partner lifecycle state persisted to Supabase for all devices.',
        });
      }
    } finally {
      setIsSyncingRemote(false);
    }
  };

  const handleVerify = async () => {
    if (!form.id) return;
    const updated = verifyPartnerAction(form.id, 'Admin');
    setForm(updated);
    const st = getPartnerLifecycleState(updated);
    setLifecycleStage(st.stage);
    onSave(updated, st.stage);
    await syncLifecycleAction(form.id, 'verify', updated.verificationDetails, 'Verified & persisted to Supabase.');
  };

  const handleActivate = async () => {
    if (!form.id) return;
    try {
      const updated = activatePartnerAction(form.id);
      setForm(updated);
      const st = getPartnerLifecycleState(updated);
      setLifecycleStage(st.stage);
      onSave(updated, st.stage);
      await syncLifecycleAction(form.id, 'activate', undefined, 'Partner activated & persisted to Supabase.');
    } catch (err: any) {
      setSyncFeedback({ type: 'error', text: err?.message || 'Activation failed' });
    }
  };

  const handleEnableRouting = async () => {
    if (!form.id) return;
    try {
      const updated = enableConciergeRoutingAction(form.id);
      setForm(updated);
      const st = getPartnerLifecycleState(updated);
      setLifecycleStage(st.stage);
      onSave(updated, st.stage);
      await syncLifecycleAction(form.id, 'enable_routing', undefined, 'Concierge routing enabled & persisted to Supabase.');
    } catch (err: any) {
      setSyncFeedback({ type: 'error', text: err?.message || 'Enabling routing failed' });
    }
  };

  const handleDisableRouting = async () => {
    if (!form.id) return;
    const updated = disableConciergeRoutingAction(form.id);
    setForm(updated);
    const st = getPartnerLifecycleState(updated);
    setLifecycleStage(st.stage);
    onSave(updated, st.stage);
    await syncLifecycleAction(form.id, 'disable_routing', undefined, 'Concierge routing disabled & persisted to Supabase.');
  };

  const handleSuspend = async () => {
    if (!form.id) return;
    const updated = suspendPartnerAction(form.id, 'Suspended via Partner Studio');
    setForm(updated);
    const st = getPartnerLifecycleState(updated);
    setLifecycleStage(st.stage);
    onSave(updated, st.stage);
    await syncLifecycleAction(form.id, 'suspend', 'Suspended via Partner Studio', 'Partner suspended & persisted to Supabase.');
  };

  const handleRetire = async () => {
    if (!form.id) return;
    if (window.confirm('Retire this partner profile? It will be archived and excluded from active routing while preserving all historical records.')) {
      const updated = retirePartnerAction(form.id, 'Retired via Partner Studio');
      setForm(updated);
      const st = getPartnerLifecycleState(updated);
      setLifecycleStage(st.stage);
      onSave(updated, st.stage);
      await syncLifecycleAction(form.id, 'retire', 'Retired via Partner Studio', 'Partner retired & persisted to Supabase.');
    }
  };

  const handleReactivate = async () => {
    if (!form.id) return;
    const updated = reactivatePartnerAction(form.id);
    setForm(updated);
    const st = getPartnerLifecycleState(updated);
    setLifecycleStage(st.stage);
    onSave(updated, st.stage);
    await syncLifecycleAction(form.id, 'reactivate', undefined, 'Partner reactivated & persisted to Supabase.');
  };

  const handleTogglePrivateOpeningsPermission = async (nextAllowed: boolean) => {
    if (!form.id) return;
    setIsTogglingPrivileges(true);
    setPrivilegesError(null);
    setSyncFeedback(null);
    try {
      const res = await togglePartnerPrivilegePermissionAdmin({
        partnerId: form.id,
        publicCode: form.publicCode || form.id,
        canPublishPrivileges: nextAllowed,
      });
      if (!res.success || typeof res.canPublishPrivileges !== 'boolean') {
        setPrivilegesError(res.error || 'Could not update Private Openings permission in Supabase.');
        return;
      }
      const persistedVal = res.canPublishPrivileges;
      const updatedPartner = { ...form, canPublishPrivileges: persistedVal } as Partner;
      setForm(updatedPartner);
      savePartnerProfile(updatedPartner);
      onSave(updatedPartner, getPartnerLifecycleState(updatedPartner).stage);
      setSyncFeedback({
        type: 'success',
        text: persistedVal
          ? `Trusted Private Openings enabled for ${effectiveCountryCode} partner.`
          : 'Trusted Private Openings permission revoked immediately.',
      });
    } finally {
      setIsTogglingPrivileges(false);
    }
  };

  const handleTogglePrivateEscapesPermission = async (nextAllowed: boolean) => {
    if (!form.id) return;
    setIsTogglingPrivateEscapes(true);
    setPrivateEscapesError(null);
    setSyncFeedback(null);
    try {
      const res = await togglePartnerPrivateEscapesPermissionAdmin({
        partnerId: form.id,
        publicCode: form.publicCode || form.id,
        allowed: nextAllowed,
      });
      if (!res.success || typeof res.canPublishPrivateEscapes !== 'boolean') {
        setPrivateEscapesError(res.error || 'Could not update Private Escapes eligibility in Supabase.');
        return;
      }
      const persistedVal = res.canPublishPrivateEscapes;
      const updatedPartner = { ...form, canPublishPrivateEscapes: persistedVal } as Partner;
      setForm(updatedPartner);
      savePartnerProfile(updatedPartner);
      onSave(updatedPartner, getPartnerLifecycleState(updatedPartner).stage);
      setSyncFeedback({
        type: 'success',
        text: persistedVal
          ? `Private Escapes eligibility enabled for ${effectiveCountryCode} partner.`
          : 'Private Escapes eligibility revoked immediately.',
      });
    } finally {
      setIsTogglingPrivateEscapes(false);
    }
  };

  const handleSyncLocalGovernanceToCloud = async () => {
    if (!form.id) return;
    setIsSyncingRemote(true);
    setSyncFeedback(null);
    try {
      const st = getPartnerLifecycleState(form);
      if (st.isVerified) {
        const vRes = await persistPartnerLifecycleToServer(form.id, 'verify', {
          note: form.verificationDetails || 'Explicitly synced from Studio Admin governance panel.',
        });
        if (!vRes.success) {
          setSyncFeedback({ type: 'error', text: vRes.message || vRes.error || 'Verification sync failed.' });
          return;
        }
      }
      if (st.isActive) {
        const aRes = await persistPartnerLifecycleToServer(form.id, 'activate');
        if (!aRes.success) {
          setSyncFeedback({ type: 'error', text: aRes.message || aRes.error || 'Activation sync failed.' });
          return;
        }
        if (st.isConciergeRoutable) {
          const rRes = await persistPartnerLifecycleToServer(form.id, 'enable_routing');
          if (!rRes.success) {
            setSyncFeedback({ type: 'error', text: rRes.message || rRes.error || 'Routing sync failed.' });
            return;
          }
        }
      } else if (st.isSuspended) {
        const sRes = await persistPartnerLifecycleToServer(form.id, 'suspend', { note: form.verificationDetails });
        if (!sRes.success) {
          setSyncFeedback({ type: 'error', text: sRes.message || sRes.error || 'Suspend sync failed.' });
          return;
        }
      } else if (st.isRetired) {
        const rRes = await persistPartnerLifecycleToServer(form.id, 'retire', { note: form.verificationDetails });
        if (!rRes.success) {
          setSyncFeedback({ type: 'error', text: rRes.message || rRes.error || 'Archive sync failed.' });
          return;
        }
      }
      setSyncFeedback({
        type: 'success',
        text: `Cloud state synchronized: Stage=${st.stage}, Routing=${st.isConciergeRoutable ? 'YES' : 'NO'}.`,
      });
    } finally {
      setIsSyncingRemote(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSyncingRemote) return;
    if (!form.nameEn || !form.nameEn.trim()) {
      setSyncFeedback({ type: 'error', text: 'Please provide a partner name.' });
      return;
    }

    const updatedExpertise = expertiseInput.split('\n').map(s => s.trim()).filter(Boolean);
    const updatedLinkedRecs = linkedRecsInput.split('\n').map(s => s.trim()).filter(Boolean);

    const profileOverrides = {
      nameEn: form.nameEn.trim(),
      nameSr: (form.nameSr || form.nameEn).trim(),
      nameZh: (form.nameZh || form.nameEn || '').trim(),
      category: form.category || 'Tourist Guide',
      partnerType: form.partnerType || 'Individual',
      locationEn: form.locationEn || selectedServiceAreas[0] || (isMontenegro ? 'Boka Bay & Kotor' : 'Belgrade'),
      locationSr: form.locationSr,
      locationZh: form.locationZh,
      phone: form.phone,
      email: form.email,
      whatsApp: form.whatsApp,
      website: form.website,
      directContactAvailable: form.directContactAvailable,
      directBookingPhone: form.directBookingPhone,
      directBookingWhatsApp: form.directBookingWhatsApp,
      directBookingEmail: form.directBookingEmail,
      directBookingUrl: form.directBookingUrl,
      directBookingNotes: form.directBookingNotes,
      serviceAreas: selectedServiceAreas,
      languages: selectedLanguages,
      expertise: updatedExpertise,
      linkedRecommendations: updatedLinkedRecs,
    };

    if (!isEditing) {
      const cleanCountry = String(form.countryCode || effectiveCountryCode || '').trim().toUpperCase();
      const cleanPublicCode = publicCodeInput.trim().replace(/\s+/g, ' ').toUpperCase();
      const cleanTempPin = initialPinInput.trim();

      if (!cleanCountry || cleanCountry === 'ZZ') {
        setSyncFeedback({
          type: 'error',
          text: 'Manual partner creation requires a valid non-test destination country.',
        });
        return;
      }
      if (!cleanPublicCode || cleanPublicCode.length < 3 || cleanPublicCode.length > 16) {
        setSyncFeedback({
          type: 'error',
          text: 'Please provide a unique Partner Public Code (3–16 characters).',
        });
        return;
      }
      if (/^IDEMO([-_\s]|$)/i.test(cleanPublicCode)) {
        setSyncFeedback({
          type: 'error',
          text: 'Codes starting with IDEMO are reserved for country onboarding templates.',
        });
        return;
      }
      if (!/^[0-9]{4}$/.test(cleanTempPin)) {
        setSyncFeedback({
          type: 'error',
          text: 'Please provide a temporary 4-digit initial PIN (partner must replace it on first sign-in).',
        });
        return;
      }

      setIsSyncingRemote(true);
      setSyncFeedback(null);
      try {
        const provRes = await provisionPartnerInStudio({
          countryCode: cleanCountry,
          partnerName: form.nameEn.trim(),
          publicCode: cleanPublicCode,
          tempPin: cleanTempPin,
          profileOverrides,
          idempotencyKey: provisionIdempotencyKeyRef.current,
        });

        if (!provRes.success || !provRes.partnerId) {
          if (provRes.error === 'IDEMPOTENCY_PAYLOAD_CONFLICT') {
            provisionIdempotencyKeyRef.current = generateOnboardingIdempotencyKey();
          }
          setSyncFeedback({
            type: 'error',
            text: `Partner provisioning failed (${provRes.error || 'ERROR'}): ${provRes.message || 'Check Studio permissions and target country scope.'}`,
          });
          return;
        }

        const newlyProvisionedPartner: Partner = {
          ...form,
          id: provRes.partnerId,
          publicCode: provRes.publicCode || cleanPublicCode,
          countryCode: (provRes.countryCode || cleanCountry) as CountryIsoCode,
          nameEn: provRes.name || form.nameEn.trim(),
          nameSr: form.nameSr || form.nameEn.trim(),
          nameZh: form.nameZh || form.nameEn.trim(),
          category: form.category || 'Tourist Guide',
          partnerType: form.partnerType || 'Individual',
          pinHash: '0000000000000000000000000000000000000000000000000000000000000000',
          verificationStatus: 'unverified',
          stage: 'Candidate',
          status: 'invited',
          conciergeRoutingEligible: 'No',
          canPublishPrivileges: false,
          canPublishPrivateEscapes: false,
          serviceAreas: selectedServiceAreas,
          languages: selectedLanguages,
          locationEn: form.locationEn || selectedServiceAreas[0] || (isMontenegro ? 'Boka Bay & Kotor' : 'Belgrade'),
          expertise: updatedExpertise,
          linkedRecommendations: updatedLinkedRecs,
        } as Partner;

        const savedNew = savePartnerProfile(newlyProvisionedPartner);
        const stNew = getPartnerLifecycleState(savedNew);
        setInitialPinInput('');
        provisionIdempotencyKeyRef.current = generateOnboardingIdempotencyKey();
        onSave(savedNew, stNew.stage);
        onClose();
        return;
      } finally {
        setIsSyncingRemote(false);
      }
    }

    const resolvedId = form.id || `P-${Math.floor(100 + Math.random() * 900)}`;
    const updatedPartner: Partner = {
      ...form,
      id: resolvedId,
      countryCode: form.countryCode || effectiveCountryCode,
      nameEn: form.nameEn || 'New Partner',
      nameSr: form.nameSr || form.nameEn || 'Novi Partner',
      nameZh: form.nameZh || form.nameEn || '',
      category: form.category || 'Tourist Guide',
      partnerType: form.partnerType || 'Individual',
      pinHash: form.pinHash || '0000000000000000000000000000000000000000000000000000000000000000',
      serviceAreas: selectedServiceAreas,
      languages: selectedLanguages,
      locationEn: form.locationEn || selectedServiceAreas[0] || (isMontenegro ? 'Boka Bay & Kotor' : 'Belgrade'),
      expertise: updatedExpertise,
      linkedRecommendations: updatedLinkedRecs
    } as Partner;

    // Preserves existing lifecycle state without automatic escalation
    const saved = savePartnerProfile(updatedPartner);
    const st = getPartnerLifecycleState(saved);
    onSave(saved, st.stage);

    setIsSyncingRemote(true);
    setSyncFeedback(null);
    try {
      const res = await persistPartnerLifecycleToServer(resolvedId, 'save_profile', { profileOverrides });
      if (!res.success) {
        setSyncFeedback({
          type: 'error',
          text: `Saved locally, but Supabase sync failed (${res.error || 'ERROR'}): ${res.message || 'Verify SQL migration is pushed.'}`,
        });
        return;
      }
    } finally {
      setIsSyncingRemote(false);
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-[300] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto font-sans">
      <div className="w-full max-w-4xl bg-white border border-[#E5E3DB] rounded-3xl shadow-2xl overflow-hidden my-8 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-[#23251E] text-white p-5 px-6 flex items-center justify-between border-b border-[#32352B] shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-white/10 text-[#C5A059]">
              <Building2 size={18} />
            </div>
            <div>
              <span className="font-mono text-[9px] uppercase tracking-widest text-[#C5A059] font-bold block">
                {isEditing ? `PARTNER MANAGEMENT SYSTEM • ${form.id}` : 'NEW PARTNER ONBOARDING'}
              </span>
              <h2 className="font-serif text-lg font-bold text-white leading-tight">
                {isEditing ? `Manage: ${form.nameEn}` : 'Onboard New Experience Partner'}
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-white/70 hover:text-white transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="bg-[#FAF9F5] border-b border-[#E5E3DB] px-6 py-2 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 font-mono text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('info')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
                activeTab === 'info' ? 'bg-[#23251E] text-white' : 'text-[#8C8A7D] hover:text-[#1E2E20]'
              }`}
            >
              1. Profile & Offerings
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('contact')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
                activeTab === 'contact' ? 'bg-[#23251E] text-white' : 'text-[#8C8A7D] hover:text-[#1E2E20]'
              }`}
            >
              2. Contact & Booking
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('routing')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
                activeTab === 'routing' ? 'bg-[#23251E] text-white' : 'text-[#8C8A7D] hover:text-[#1E2E20]'
              }`}
            >
              3. Routing & Mappings
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('governance')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
                activeTab === 'governance' ? 'bg-[#23251E] text-white' : 'text-[#8C8A7D] hover:text-[#1E2E20]'
              }`}
            >
              4. Lifecycle & Verification
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 text-[10.5px] font-mono">
            <span className="text-[#8C8A7D]">Stage:</span>
            <span className="font-bold text-[#2E7D32] uppercase">{lifecycleStage}</span>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* TAB 1: PROFILE & OFFERINGS */}
          {activeTab === 'info' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block font-mono text-[10px] uppercase font-bold text-[#8C8A7D] mb-1">
                    Partner Name (English) *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.nameEn || ''}
                    onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                    placeholder="e.g., Restoran Ambar & Waterfront Fine Dining"
                    className="w-full h-11 px-3.5 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-sm font-serif font-bold text-[#1E2E20] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase font-bold text-[#8C8A7D] mb-1">
                    Category *
                  </label>
                  <select
                    value={form.category || 'Tourist Guide'}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full h-11 px-3 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-xs font-mono font-bold text-[#1E2E20] outline-none"
                  >
                    {CATEGORY_OPTIONS.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono text-[10px] uppercase font-bold text-[#8C8A7D] mb-1">
                    Serbian Translation Name
                  </label>
                  <input
                    type="text"
                    value={form.nameSr || ''}
                    onChange={(e) => setForm({ ...form, nameSr: e.target.value })}
                    placeholder="e.g., Ресторан Амбар"
                    className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-xs font-sans text-[#1E2E20] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase font-bold text-[#8C8A7D] mb-1">
                    Entity / Partner Type
                  </label>
                  <select
                    value={form.partnerType || 'Individual'}
                    onChange={(e) => setForm({ ...form, partnerType: e.target.value as 'Individual' | 'Organisation' })}
                    className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-xs font-mono font-bold text-[#1E2E20] outline-none"
                  >
                    <option value="Individual">Individual Guide / Local Artisan</option>
                    <option value="Organisation">Organisation / Business Entity</option>
                  </select>
                </div>
              </div>

              {!isEditing && (
                <div className="p-4 bg-[#FAF9F5] border border-[#E5E3DB] rounded-2xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase font-bold text-[#1E2E20]">
                      Authoritative Studio Provisioning ({effectiveCountryCode})
                    </span>
                    <span className="font-mono text-[10px] uppercase font-bold text-[#8C8A7D]">
                      Starts Unverified • Must Replace PIN on First Sign-In
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-mono text-[10px] uppercase font-bold text-[#8C8A7D] mb-1">
                        Partner Public Code (3–16 chars) *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={16}
                        data-testid="studio-provision-public-code-input"
                        value={publicCodeInput}
                        onChange={(e) => setPublicCodeInput(e.target.value.toUpperCase().slice(0, 16))}
                        placeholder="e.g. KAFANA_ZORA"
                        className="w-full h-10 px-3 bg-white border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-xs font-mono font-bold text-[#1E2E20] outline-none tracking-wider"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] uppercase font-bold text-[#8C8A7D] mb-1">
                        Temporary 4-Digit Initial PIN *
                      </label>
                      <input
                        type="password"
                        inputMode="numeric"
                        autoComplete="new-password"
                        required
                        maxLength={4}
                        data-testid="studio-provision-temp-pin-input"
                        value={initialPinInput}
                        onChange={(e) => setInitialPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="4 digits"
                        className="w-full sm:w-48 h-10 px-3 bg-white border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-xs font-mono font-bold text-[#1E2E20] outline-none tracking-widest"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Service Areas */}
              <div>
                <label className="block font-mono text-[10px] uppercase font-bold text-[#8C8A7D] mb-1.5">
                  Regional Service Areas
                </label>
                <div className="flex flex-wrap gap-2">
                  {serviceAreaOptions.map((area) => {
                    const isSelected = selectedServiceAreas.includes(area);
                    return (
                      <button
                        key={area}
                        type="button"
                        onClick={() => toggleServiceArea(area)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-mono transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#23251E] text-white font-bold'
                            : 'bg-[#FAF9F5] text-[#8C8A7D] border border-[#E5E3DB] hover:text-[#1E2E20]'
                        }`}
                      >
                        {area}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Spoken Languages */}
              <div>
                <label className="block font-mono text-[10px] uppercase font-bold text-[#8C8A7D] mb-1.5">
                  Spoken Languages
                </label>
                <div className="flex flex-wrap gap-2">
                  {languageOptions.map((lang) => {
                    const isSelected = selectedLanguages.includes(lang);
                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => toggleLanguage(lang)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-mono transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#23251E] text-white font-bold'
                            : 'bg-[#FAF9F5] text-[#8C8A7D] border border-[#E5E3DB] hover:text-[#1E2E20]'
                        }`}
                      >
                        {lang}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Expertise Bullet points */}
              <div>
                <label className="block font-mono text-[10px] uppercase font-bold text-[#8C8A7D] mb-1">
                  Key Capabilities & Expertise (One per line)
                </label>
                <textarea
                  rows={3}
                  value={expertiseInput}
                  onChange={(e) => setExpertiseInput(e.target.value)}
                  placeholder="e.g. Customized private city walks&#10;Sommelier-guided wine tasting&#10;VIP transport coordination"
                  className="w-full p-3 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-xs font-sans text-[#1E2E20] outline-none leading-relaxed"
                />
              </div>
            </div>
          )}

          {/* TAB 2: CONTACT & BOOKING */}
          {activeTab === 'contact' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono text-[10px] uppercase font-bold text-[#8C8A7D] mb-1">
                    Primary Contact Email
                  </label>
                  <input
                    type="email"
                    value={form.email || ''}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder={isMontenegro ? 'reservation@partner.me' : 'reservation@partner.rs'}
                    className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-xs font-mono text-[#1E2E20] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase font-bold text-[#8C8A7D] mb-1">
                    Primary Phone Number
                  </label>
                  <input
                    type="text"
                    value={form.phone || ''}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder={isMontenegro ? '+382 67 123 456' : '+381 64 123 4567'}
                    className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-xs font-mono text-[#1E2E20] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono text-[10px] uppercase font-bold text-[#8C8A7D] mb-1">
                    WhatsApp Contact
                  </label>
                  <input
                    type="text"
                    value={form.whatsApp || ''}
                    onChange={(e) => setForm({ ...form, whatsApp: e.target.value })}
                    placeholder={isMontenegro ? '+382 67 123 456' : '+381 64 123 4567'}
                    className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-xs font-mono text-[#1E2E20] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase font-bold text-[#8C8A7D] mb-1">
                    Official Website URL
                  </label>
                  <input
                    type="url"
                    value={form.website || ''}
                    onChange={(e) => setForm({ ...form, website: e.target.value })}
                    placeholder={isMontenegro ? 'https://partner.me' : 'https://partner.rs'}
                    className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-xs font-mono text-[#1E2E20] outline-none"
                  />
                </div>
              </div>

              {/* Direct Booking Notes */}
              <div className="p-4 bg-[#FAF9F5] rounded-2xl border border-[#E5E3DB] space-y-3">
                <span className="font-mono text-xs uppercase font-bold text-[#1E2E20] block">
                  Direct Guest Booking Channel Instructions
                </span>
                <input
                  type="text"
                  value={form.directBookingUrl || ''}
                  onChange={(e) => setForm({ ...form, directBookingUrl: e.target.value })}
                  placeholder="Direct Booking Engine URL (optional)"
                  className="w-full h-10 px-3 bg-white border border-[#E5E3DB] rounded-xl text-xs font-mono text-[#1E2E20] outline-none"
                />
                <textarea
                  rows={2}
                  value={form.directBookingNotes || ''}
                  onChange={(e) => setForm({ ...form, directBookingNotes: e.target.value })}
                  placeholder="Notes for traveler concierge desk on direct booking process..."
                  className="w-full p-2.5 bg-white border border-[#E5E3DB] rounded-xl text-xs font-sans text-[#1E2E20] outline-none"
                />
              </div>

              {/* Notification Preferences */}
              <div className="p-4 bg-[#FAF9F5] rounded-2xl border border-[#E5E3DB] space-y-3">
                <div className="flex items-center gap-2">
                  <Bell size={16} className="text-[#C5A059]" />
                  <span className="font-mono text-xs uppercase font-bold text-[#1E2E20]">
                    Inquiry Notification & Dispatch Channel
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs">
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-[#8C8A7D] mb-1">Dispatch Method</label>
                    <select
                      value={notificationChannel}
                      onChange={(e) => setNotificationChannel(e.target.value as any)}
                      className="w-full h-9 px-3 bg-white border border-[#E5E3DB] rounded-xl font-bold text-[#1E2E20]"
                    >
                      <option value="Email font-bold">Encrypted Email Dispatch</option>
                      <option value="WhatsApp">Direct WhatsApp Business</option>
                      <option value="SMS">Automated SMS Notification</option>
                      <option value="Webhook">Webhook Integration API</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-bold text-[#8C8A7D] mb-1">Batch Frequency</label>
                    <select
                      value={notificationFrequency}
                      onChange={(e) => setNotificationFrequency(e.target.value as any)}
                      className="w-full h-9 px-3 bg-white border border-[#E5E3DB] rounded-xl font-bold text-[#1E2E20]"
                    >
                      <option value="Immediate">Immediate Real-time Dispatch</option>
                      <option value="Daily Digest">Daily Digest Summary (20:00 UTC)</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: ROUTING & MAPPINGS */}
          {activeTab === 'routing' && (
            <div className="space-y-4">
              {/* Linked Recommendations */}
              <div>
                <label className="block font-mono text-[10px] uppercase font-bold text-[#8C8A7D] mb-1">
                  Mapped Curated Recommendation Items (One title per line)
                </label>
                <textarea
                  rows={4}
                  value={linkedRecsInput}
                  onChange={(e) => setLinkedRecsInput(e.target.value)}
                  placeholder={
                    isMontenegro
                      ? 'Perast & Our Lady of the Rocks\nLovćen Mausoleum & Serpentine'
                      : 'Belgrade Fortress & Kalemegdan Park\nSaint Sava Temple (Hram Svetog Save)'
                  }
                  className="w-full p-3 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-xs font-mono text-[#1E2E20] outline-none leading-relaxed"
                />
                <p className="text-[10px] text-[#8C8A7D] font-mono mt-1">
                  When travelers query these recommendation items, this partner receives direct routing priority.
                </p>
              </div>

              {/* Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-[#FAF9F5] border border-[#E5E3DB] rounded-2xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs uppercase font-bold text-[#1E2E20]">Concierge Routing</span>
                    <select
                      value={form.conciergeRoutingEligible || 'Yes'}
                      onChange={(e) => setForm({ ...form, conciergeRoutingEligible: e.target.value })}
                      className="h-8 px-2 bg-white border border-[#E5E3DB] rounded-lg text-xs font-mono font-bold"
                    >
                      <option value="Yes">Eligible</option>
                      <option value="Pending qualification">Pending</option>
                      <option value="No">Disabled</option>
                    </select>
                  </div>
                  <p className="text-[10.5px] text-[#8C8A7D] font-mono">
                    Enables automated traveler inquiry matching via edge functions.
                  </p>
                </div>

                <div className="p-4 bg-[#FAF9F5] border border-[#E5E3DB] rounded-2xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs uppercase font-bold text-[#1E2E20]">Direct Guest Access</span>
                    <select
                      value={form.directContactAvailable || 'Yes'}
                      onChange={(e) => setForm({ ...form, directContactAvailable: e.target.value })}
                      className="h-8 px-2 bg-white border border-[#E5E3DB] rounded-lg text-xs font-mono font-bold"
                    >
                      <option value="Yes">Available</option>
                      <option value="No">Unavailable</option>
                    </select>
                  </div>
                  <p className="text-[10.5px] text-[#8C8A7D] font-mono">
                    Displays verified direct contact badges on public experience details.
                  </p>
                </div>
              </div>

              {/* Stage 1 Verified Specialist Capabilities */}
              <StudioCapabilityPanel mode="partner" entityId={form.id} />

              {/* QR Attribution Generator */}
              <div className="p-4 bg-[#FAF9F5] border border-[#E5E3DB] rounded-2xl space-y-3">
                <div className="flex items-center gap-2">
                  <QrCode size={16} className="text-[#8A1F1F]" />
                  <span className="font-mono text-xs uppercase font-bold text-[#1E2E20]">
                    QR Attribution Link Code
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={`QR_${(form.nameEn || 'PARTNER').replace(/[^a-zA-Z0-9]/g, '_').toUpperCase()}_${form.id}`}
                    className="flex-1 h-9 px-3 bg-white border border-[#E5E3DB] rounded-xl text-xs font-mono text-[#1E2E20] select-all"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: GOVERNANCE & LIFECYCLE STAGE */}
          {activeTab === 'governance' && (
            <div className="space-y-4">
              <div>
                <label className="block font-mono text-[10px] uppercase font-bold text-[#8C8A7D] mb-1">
                  Verification Details & Curator Audit Log
                </label>
                <textarea
                  rows={3}
                  value={form.verificationDetails || ''}
                  onChange={(e) => setForm({ ...form, verificationDetails: e.target.value })}
                  placeholder="Record verification proof, registration checks, and background qualification notes..."
                  className="w-full p-3 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-xs font-sans text-[#1E2E20] outline-none leading-relaxed"
                />
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase font-bold text-[#8C8A7D] mb-1">
                  Last Verification Date
                </label>
                <input
                  type="date"
                  value={form.lastVerified || new Date().toISOString().split('T')[0]}
                  onChange={(e) => setForm({ ...form, lastVerified: e.target.value })}
                  className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DB] rounded-xl text-xs font-mono text-[#1E2E20] outline-none"
                />
              </div>

              {/* Trusted Partner Instant Publish for Private Openings (Option B) */}
              <div className="p-4 rounded-xl border border-[#E5E3DB] bg-[#FAF9F5] space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <span className="font-mono text-[10px] uppercase font-bold text-[#8C8A7D] block">
                      Urgent Limited-Time Openings ({effectiveCountryCode})
                    </span>
                    <div className="font-serif text-sm font-bold text-[#1E2E20] mt-0.5">
                      Trusted for Private Openings
                    </div>
                    <p className="text-[11.5px] font-sans text-[#6B6A60] mt-0.5 leading-relaxed">
                      Allows this active partner to publish up to 2 live last-minute openings (max 7 days) directly for {effectiveCountryCode} visitors, with instant Admin kill-switch control.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2.5 shrink-0">
                    {privilegesError && (
                      <span
                        role="alert"
                        data-testid="studio-privileges-permission-error"
                        className="max-w-[240px] text-[11px] font-mono font-medium text-[#800020] bg-[#FDF2F2] border border-[#F5C2C7] rounded-lg px-2.5 py-1.5 leading-snug"
                      >
                        {privilegesError}
                      </span>
                    )}
                    <div className="flex flex-col items-end gap-1">
                      <button
                        type="button"
                        data-testid="studio-toggle-can-publish-privileges"
                        title={
                          form.canPublishPrivileges
                            ? 'Click to revoke Private Openings access'
                            : 'Grant Private Openings access'
                        }
                        aria-label={
                          isTogglingPrivileges
                            ? 'Saving Private Openings access'
                            : form.canPublishPrivileges
                              ? 'Granted — click to revoke Private Openings access'
                              : 'Grant Private Openings access'
                        }
                        disabled={
                          isTogglingPrivileges ||
                          isHydratingPermissions ||
                          (!form.canPublishPrivileges && !lifecycleState.isActive)
                        }
                        onClick={() => handleTogglePrivateOpeningsPermission(!form.canPublishPrivileges)}
                        className={`min-h-[44px] px-4 py-2 rounded-xl font-mono text-[11px] font-bold uppercase tracking-wide transition-colors shrink-0 cursor-pointer disabled:opacity-50 ${
                          form.canPublishPrivileges
                            ? 'bg-[#2E7D32] hover:bg-[#1B5E20] text-white'
                            : 'bg-[#23251E] hover:bg-[#34372D] text-white'
                        }`}
                      >
                        {isTogglingPrivileges
                          ? 'SAVING…'
                          : form.canPublishPrivileges
                            ? 'GRANTED ✓'
                            : 'GRANT ACCESS'}
                      </button>
                      {form.canPublishPrivileges && !isTogglingPrivileges && (
                        <span className="text-[10px] font-mono text-[#6B6A60]">Click to revoke</span>
                      )}
                    </div>
                  </div>
                </div>
                {!lifecycleState.isActive && !form.canPublishPrivileges && (
                  <p className="text-[11px] font-mono text-[#8C8A7D]">
                    Activate this partner first before granting Trusted Private Openings access.
                  </p>
                )}
              </div>

              {/* Discreet Percentage-Led Hospitality Offers: Private Escapes Eligibility */}
              <div className="p-4 rounded-xl border border-[#E5E3DB] bg-[#FAF9F5] space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <span className="font-mono text-[10px] uppercase font-bold text-[#8C8A7D] block">
                      Discreet Hospitality Channel ({effectiveCountryCode})
                    </span>
                    <div className="font-serif text-sm font-bold text-[#1E2E20] mt-0.5">
                      Eligible for Private Escapes
                    </div>
                    <p className="text-[11.5px] font-sans text-[#6B6A60] mt-0.5 leading-relaxed">
                      Grants this invited hotel, resort, or standalone day spa access to submit percentage-led Private Escapes offers (20%–80%) for Studio approval.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2.5 shrink-0">
                    {privateEscapesError && (
                      <span
                        role="alert"
                        data-testid="studio-private-escapes-permission-error"
                        className="max-w-[240px] text-[11px] font-mono font-medium text-[#800020] bg-[#FDF2F2] border border-[#F5C2C7] rounded-lg px-2.5 py-1.5 leading-snug"
                      >
                        {privateEscapesError}
                      </span>
                    )}
                    <div className="flex flex-col items-end gap-1">
                      <button
                        type="button"
                        data-testid="studio-toggle-can-publish-private-escapes"
                        title={
                          form.canPublishPrivateEscapes
                            ? 'Click to revoke Private Escapes access'
                            : 'Grant Private Escapes access'
                        }
                        aria-label={
                          isTogglingPrivateEscapes
                            ? 'Saving Private Escapes access'
                            : form.canPublishPrivateEscapes
                              ? 'Granted — click to revoke Private Escapes access'
                              : 'Grant Private Escapes access'
                        }
                        disabled={
                          isTogglingPrivateEscapes ||
                          isHydratingPermissions ||
                          (!form.canPublishPrivateEscapes && !lifecycleState.isActive)
                        }
                        onClick={() => handleTogglePrivateEscapesPermission(!form.canPublishPrivateEscapes)}
                        className={`min-h-[44px] px-4 py-2 rounded-xl font-mono text-[11px] font-bold uppercase tracking-wide transition-colors shrink-0 cursor-pointer disabled:opacity-50 ${
                          form.canPublishPrivateEscapes
                            ? 'bg-[#2E7D32] hover:bg-[#1B5E20] text-white'
                            : 'bg-[#23251E] hover:bg-[#34372D] text-white'
                        }`}
                      >
                        {isTogglingPrivateEscapes
                          ? 'SAVING…'
                          : form.canPublishPrivateEscapes
                            ? 'GRANTED ✓'
                            : 'GRANT ACCESS'}
                      </button>
                      {form.canPublishPrivateEscapes && !isTogglingPrivateEscapes && (
                        <span className="text-[10px] font-mono text-[#6B6A60]">Click to revoke</span>
                      )}
                    </div>
                  </div>
                </div>
                {!lifecycleState.isActive && !form.canPublishPrivateEscapes && (
                  <p className="text-[11px] font-mono text-[#8C8A7D]">
                    Activate this partner first before granting Private Escapes eligibility.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* PIPELINE & PARTNER READINESS SCORE CARD */}
          <div className="p-5 bg-white border border-[#E5E3DB] rounded-2xl space-y-4">
            <div className="border-b border-[#E5E3DB] pb-3">
              <span className="font-mono text-[9.5px] uppercase font-bold text-[#8C8A7D] block">
                Partner Governance Stage & Readiness Audit
              </span>
              <span className="font-serif font-bold text-sm text-[#1E2E20]">
                Lifecycle Stage & Operational Readiness
              </span>
            </div>

            {/* GOVERNED LIFECYCLE ACTIONS PANEL */}
            <div className="space-y-3 p-4 bg-[#FAF9F5] border border-[#E5E3DB] rounded-xl font-mono text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E3DB] pb-3">
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#8C8A7D] block">Current Governed State</span>
                  <div className="flex items-center gap-2 mt-1">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold uppercase border ${
                      lifecycleState.stage === 'Active' ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9]' :
                      lifecycleState.stage === 'Suspended' || lifecycleState.stage === 'Archived' ? 'bg-[#FFEBEE] text-[#C62828] border-[#FFCDD2]' :
                      lifecycleState.stage === 'Approved' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                      'bg-[#FFF8E1] text-[#F57F17] border-[#FFE082]'
                    }`}>
                      Stage: {lifecycleState.stage}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold uppercase border ${
                      lifecycleState.isVerified ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-gray-100 text-gray-600 border-gray-200'
                    }`}>
                      {lifecycleState.isVerified ? 'VERIFIED' : 'UNVERIFIED'}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold uppercase border ${
                      lifecycleState.isRoutable ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9]' : 'bg-gray-100 text-gray-600 border-gray-200'
                    }`}>
                      ROUTING: {lifecycleState.isRoutable ? 'YES' : 'NO'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Explicit Governed Action Buttons */}
              <div className="pt-2 space-y-2">
                <span className="text-[10px] uppercase font-bold text-[#8C8A7D] block">Explicit Admin Governance Actions</span>
                <div className="flex flex-wrap gap-2">
                  {lifecycleState.mayVerify && (
                    <button
                      type="button"
                      onClick={handleVerify}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] uppercase flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <ShieldCheck size={13} />
                      Verify Profile
                    </button>
                  )}

                  {lifecycleState.mayActivate && (
                    <button
                      type="button"
                      onClick={handleActivate}
                      className="px-3 py-1.5 rounded-lg bg-[#2E7D32] hover:bg-[#1B5E20] text-white font-bold text-[11px] uppercase flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Power size={13} />
                      Activate Partner
                    </button>
                  )}

                  {lifecycleState.mayEnableRouting && (
                    <button
                      type="button"
                      onClick={handleEnableRouting}
                      className="px-3 py-1.5 rounded-lg bg-[#1565C0] hover:bg-[#0D47A1] text-white font-bold text-[11px] uppercase flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Compass size={13} />
                      Enable Concierge Routing
                    </button>
                  )}

                  {lifecycleState.mayDisableRouting && (
                    <button
                      type="button"
                      onClick={handleDisableRouting}
                      className="px-3 py-1.5 rounded-lg bg-gray-600 hover:bg-gray-700 text-white font-bold text-[11px] uppercase flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Lock size={13} />
                      Disable Routing
                    </button>
                  )}

                  {lifecycleState.maySuspend && (
                    <button
                      type="button"
                      onClick={handleSuspend}
                      className="px-3 py-1.5 rounded-lg bg-[#C62828] hover:bg-[#B71C1C] text-white font-bold text-[11px] uppercase flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Lock size={13} />
                      Suspend Partner
                    </button>
                  )}

                  {lifecycleState.mayRetire && (
                    <button
                      type="button"
                      onClick={handleRetire}
                      className="px-3 py-1.5 rounded-lg bg-[#37474F] hover:bg-[#263238] text-white font-bold text-[11px] uppercase flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Trash2 size={13} />
                      Retire / Archive
                    </button>
                  )}

                  {lifecycleState.mayReactivate && (
                    <button
                      type="button"
                      disabled={isSyncingRemote}
                      onClick={handleReactivate}
                      className="px-3 py-1.5 rounded-lg bg-[#2E7D32] hover:bg-[#1B5E20] text-white font-bold text-[11px] uppercase flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw size={13} />
                      Reactivate Partner
                    </button>
                  )}

                  {isEditing && form.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(form.id) && (() => {
                    const cachedRaw =
                      safeStorage.getItem(`idemo_partner_passport_${form.id.toUpperCase()}`) ||
                      safeStorage.getItem(`idemo_partner_passport_${form.id.toLowerCase()}`);
                    let cached: any = null;
                    try { cached = cachedRaw ? JSON.parse(cachedRaw) : null; } catch { cached = null; }
                    const needsCloudPush =
                      lifecycleState.stage !== 'Candidate' &&
                      (!cached?.studio_lifecycle_stage ||
                        cached.studio_lifecycle_stage !== lifecycleState.stage ||
                        Boolean(cached.concierge_routing_eligible) !== lifecycleState.isConciergeRoutable);
                    if (!needsCloudPush) return null;
                    return (
                      <button
                        type="button"
                        disabled={isSyncingRemote}
                        onClick={handleSyncLocalGovernanceToCloud}
                        className="px-3 py-1.5 rounded-lg bg-[#C5A059] hover:bg-[#B28E49] text-[#1E2E20] font-bold text-[11px] uppercase flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw size={13} className={isSyncingRemote ? 'animate-spin' : ''} />
                        Sync Active State to Cloud
                      </button>
                    );
                  })()}
                </div>
              </div>
            </div>

            {/* Partner Readiness Score Box */}
            <div className="p-4 bg-[#FAF9F5] border border-[#E5E3DB] rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-mono text-[10px] uppercase font-bold text-[#8C8A7D] block">
                    Partner Operational Readiness Score
                  </span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="font-serif text-2xl font-bold text-[#1E2E20]">
                      {readiness.scorePercentage}%
                    </span>
                    <span className="font-mono text-xs text-[#8C8A7D]">
                      ({readiness.completedItems.length} of {readiness.items.length} criteria satisfied)
                    </span>
                  </div>
                </div>

                <span className={`px-3 py-1 rounded-full font-mono text-[10px] font-bold uppercase border ${
                  readiness.scorePercentage >= 90 ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9]' :
                  readiness.scorePercentage >= 70 ? 'bg-[#FFF8E1] text-[#F57F17] border-[#FFE082]' :
                  'bg-[#FFEBEE] text-[#C62828] border-[#FFCDD2]'
                }`}>
                  {readiness.scorePercentage >= 90 ? 'Activation Ready' : readiness.scorePercentage >= 70 ? 'Pending Profile' : 'Incomplete'}
                </span>
              </div>

              {/* Progress Bar */}
              <div className="w-full bg-[#E5E3DB] h-2 rounded-full overflow-hidden">
                <div 
                  className={`h-full transition-all duration-300 ${
                    readiness.scorePercentage >= 90 ? 'bg-[#2E7D32]' :
                    readiness.scorePercentage >= 70 ? 'bg-[#C5A059]' :
                    'bg-[#8A1F1F]'
                  }`}
                  style={{ width: `${readiness.scorePercentage}%` }}
                />
              </div>

              {/* Items Breakdown */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 text-xs font-mono border-t border-[#E5E3DB]">
                <div>
                  <span className="font-bold text-[#2E7D32] flex items-center gap-1 mb-1.5 text-[10.5px] uppercase">
                    <CheckCircle2 size={13} /> Satisfied Criteria ({readiness.completedItems.length}):
                  </span>
                  <ul className="space-y-1 text-[#1E2E20] text-[11px] list-disc list-inside">
                    {readiness.completedItems.map((item, idx) => (
                      <li key={idx} className="truncate">{item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <span className="font-bold text-[#8A1F1F] flex items-center gap-1 mb-1.5 text-[10.5px] uppercase">
                    <AlertTriangle size={13} /> Action Required ({readiness.missingItems.length}):
                  </span>
                  {readiness.missingItems.length > 0 ? (
                    <ul className="space-y-1 text-[#8A1F1F] text-[11px] list-disc list-inside">
                      {readiness.missingItems.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[11px] text-[#2E7D32] italic">Partner profile meets all 10 readiness requirements.</p>
                  )}
                </div>
              </div>
            </div>

            {/* Routing & Activation Eligibility Notice */}
            <div className="p-3.5 bg-[#FAF9F5] border border-[#E5E3DB] rounded-xl flex items-center justify-between text-xs font-mono">
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className={readiness.isActivationEligible ? 'text-[#2E7D32]' : 'text-[#8C8A7D]'} />
                <div>
                  <span className="font-bold text-[#1E2E20] block">Concierge Routing & Activation Status</span>
                  <span className="text-[10.5px] text-[#8C8A7D]">
                    {readiness.isActivationEligible
                      ? 'Partner is fully verified, contactable, and eligible for active Concierge routing.'
                      : 'Complete identity, verified contact details, and routing eligibility to activate.'}
                  </span>
                </div>
              </div>
              <span className={`px-2.5 py-1 rounded-full font-bold uppercase text-[9.5px] border ${
                readiness.isActivationEligible
                  ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9]'
                  : 'bg-[#FFF8E1] text-[#F57F17] border-[#FFE082]'
              }`}>
                {readiness.isActivationEligible ? 'ROUTING READY' : 'NOT READY'}
              </span>
            </div>

            <p className="text-[10px] text-[#8C8A7D] font-mono italic text-center">
              * Note: Partner routing readiness evaluates profile completeness. A partner does not become routable solely because the score is high; existing verification and routing rules remain authoritative.
            </p>
          </div>

          {syncFeedback && (
            <div
              className={`p-3 rounded-xl border text-xs font-mono ${
                syncFeedback.type === 'success'
                  ? 'bg-[#E8F5E9] border-[#C8E6C9] text-[#2E7D32]'
                  : syncFeedback.type === 'error'
                  ? 'bg-[#FFEBEE] border-[#FFCDD2] text-[#C62828]'
                  : 'bg-[#FAF9F5] border-[#E5E3DB] text-[#1E2E20]'
              }`}
            >
              {syncFeedback.text}
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-between pt-2 border-t border-[#E5E3DB]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#E5E3DB] text-xs font-mono uppercase font-bold text-[#8C8A7D] hover:text-[#1E2E20]"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSyncingRemote}
              className="px-6 py-2.5 rounded-xl bg-[#23251E] hover:bg-[#32352B] text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shadow-sm active:scale-95 disabled:opacity-50"
            >
              <Save size={14} className="text-[#C5A059]" />
              <span>{isSyncingRemote ? 'Syncing...' : 'Save Partner Profile'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
