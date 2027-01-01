/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Package 2A.3d Modern Team & Access Workspace
 * Faithful to Render 03 (IDEMO_Studio_03_Team_Access) while strictly preserving
 * all verified 2A.3a/2A.3b/2A.3c countryTeamProvisioner.ts & Postgres RPC guards:
 *   - Individual named email invitations only (no shared mailboxes or passwords)
 *   - Country-scoped roles only (Editorial Lead, Curator, Partner Manager, Translator, Release Manager)
 *   - Public publishing disabled by default (can_publish_public = FALSE)
 *   - Live revocation with mandatory audit trail via idemo_revoke_country_team_access_secure
 *   - Optional batch IDEMO-country-team-v1 JSON import preserved without clutter
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Mail,
  Lock,
  Check,
  MoreHorizontal,
  AlertCircle,
  CheckCircle2,
  Ban,
  ChevronLeft,
  Upload,
  FileJson,
  ShieldCheck,
  Info,
  X,
} from 'lucide-react';
import { getSupabaseClient } from '../../lib/supabaseClient';
import {
  CountryStudioTeamConfigV1,
  CountryStudioTeamRole,
  validateCountryTeamConfigLocally,
  previewCountryTeamProvisioningViaSupabase,
  applyCountryTeamProvisioningViaSupabase,
  revokeCountryTeamAccessViaSupabase,
} from '../../lib/countryTeamProvisioner';
import {
  CountryTeamRosterMember,
  DEFAULT_UNDEPLOYED_2A3_CAPABILITIES,
  PersistedSentInvitation,
  STUDIO_TEAM_ROLES,
  Studio2a3BackendCapabilities,
  WizardPendingInviteDraft,
  cancelCountryTeamInvitationViaEdgeFunction,
  dispatchCountryTeamInvitationViaEdgeFunction,
  getStudioRolePlainDefinition,
  listCountryTeamMembersViaSupabase,
  probeStudio2a3BackendAvailability,
  translateValidationIssueToPlainEnglish,
} from '../../lib/countryOnboardingSelfService';

import {
  CreatorContinuityStatus,
  getCreatorContinuityStatusViaSupabase,
  nominateDesignatedSuccessorViaSupabase,
  revokeDesignatedSuccessorViaSupabase,
  setCountryPublishEntitlementViaSupabase,
  setCountrySuperAdminViaSupabase,
  transferCreatorAuthorityVoluntaryViaSupabase,
  verifyFreshMfaChallengeViaSupabase,
} from '../../lib/studioCountryScopeService';
import { StudioMfaSetupCard } from './StudioMfaSetupCard';

export interface TeamAccessCountsSummary {
  active: number;
  sent: number;
  prepared: number;
  revoked: number;
}

export interface StudioTeamAccessSectionProps {
  countryCode: string;
  countryName: string;
  isSuperAdmin: boolean;
  isCreator?: boolean;
  isCountrySuperAdmin?: boolean;
  canManageCountryTeam?: boolean;
  allowFranchiseDirectPublish?: boolean;
  isTestCountry?: boolean;
  isDesignatedSuccessor?: boolean;
  onCreatorAuthorityChanged?: () => void;
  embeddedInWizard?: boolean;
  pendingInvites?: WizardPendingInviteDraft[];
  onPendingInvitesChange?: (next: WizardPendingInviteDraft[]) => void;
  onTeamChanged?: (summary: TeamAccessCountsSummary) => void;
  onBackToWorkspace?: () => void;
}

const AVATAR_TONES = [
  'bg-[#E6DFD1] text-[#4C3D28]',
  'bg-[#DCE4D5] text-[#374B27]',
  'bg-[#EAD9D8] text-[#6B1D27]',
  'bg-[#DEE2E8] text-[#2F3E52]',
  'bg-[#E9E2CE] text-[#5C4A1E]',
];

function initialsForName(name: string, email: string): string {
  const clean = (name || email || 'U').trim();
  const parts = clean.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

export function StudioTeamAccessSection({
  countryCode,
  countryName,
  isSuperAdmin,
  isCreator = false,
  isCountrySuperAdmin = false,
  canManageCountryTeam = false,
  allowFranchiseDirectPublish = false,
  isTestCountry = false,
  isDesignatedSuccessor = false,
  onCreatorAuthorityChanged,
  embeddedInWizard = false,
  pendingInvites: controlledPendingInvites,
  onPendingInvitesChange,
  onTeamChanged,
  onBackToWorkspace,
}: StudioTeamAccessSectionProps) {
  const cc = String(countryCode || '').trim().toUpperCase();
  const canManageTeam = Boolean(canManageCountryTeam || isSuperAdmin || isCreator || isCountrySuperAdmin);

  // Creator-only Franchise Country Super Admin & publish entitlement controls
  const [csaEmailInput, setCsaEmailInput] = useState('');
  const [csaCanPublishInput, setCsaCanPublishInput] = useState(false);
  const [csaNotesInput, setCsaNotesInput] = useState('');
  const [csaBusy, setCsaBusy] = useState(false);
  const [csaFeedback, setCsaFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [franchisePublishFlag, setFranchisePublishFlag] = useState<boolean>(
    Boolean(allowFranchiseDirectPublish && !isTestCountry)
  );
  const [entitlementBusy, setEntitlementBusy] = useState(false);

  useEffect(() => {
    setFranchisePublishFlag(Boolean(allowFranchiseDirectPublish && !isTestCountry));
    setCsaFeedback(null);
  }, [cc, allowFranchiseDirectPublish, isTestCountry]);

  // Creator Continuity & Designated Successor state (integrated inside Team & Access)
  const [continuity, setContinuity] = useState<CreatorContinuityStatus | null>(null);
  const [continuityLoading, setContinuityLoading] = useState(false);
  const [successorEmailInput, setSuccessorEmailInput] = useState('');
  const [successorNoteInput, setSuccessorNoteInput] = useState('');
  const [continuityBusy, setContinuityBusy] = useState(false);
  const [continuityFeedback, setContinuityFeedback] = useState<{
    type: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);
  const [showRevokeConfirm, setShowRevokeConfirm] = useState(false);
  const [revokeReasonInput, setRevokeReasonInput] = useState('');
  const [showTransferPanel, setShowTransferPanel] = useState(false);
  const [mfaCodeInput, setMfaCodeInput] = useState('');
  const [mfaVerifying, setMfaVerifying] = useState(false);
  const [transferEmailConfirm, setTransferEmailConfirm] = useState('');
  const [transferPhraseInput, setTransferPhraseInput] = useState('');
  const [transferReasonInput, setTransferReasonInput] = useState('');

  const refreshCreatorContinuity = useCallback(async () => {
    if (embeddedInWizard) return;
    if (!isCreator && !isSuperAdmin && !isDesignatedSuccessor) return;
    setContinuityLoading(true);
    try {
      const res = await getCreatorContinuityStatusViaSupabase();
      setContinuity(res);
    } finally {
      setContinuityLoading(false);
    }
  }, [embeddedInWizard, isCreator, isSuperAdmin, isDesignatedSuccessor]);

  useEffect(() => {
    void refreshCreatorContinuity();
  }, [refreshCreatorContinuity]);

  const handleNominateSuccessor = async (e: React.FormEvent) => {
    e.preventDefault();
    setContinuityFeedback(null);
    if (!successorEmailInput.trim()) {
      setContinuityFeedback({ type: 'error', text: 'Enter the verified email address of the Designated Successor.' });
      return;
    }
    setContinuityBusy(true);
    try {
      const res = await nominateDesignatedSuccessorViaSupabase(successorEmailInput, successorNoteInput);
      if (res.success) {
        setContinuityFeedback({
          type: 'success',
          text: res.replacedPrevious
            ? 'Previous dormant successor replaced. New Designated Successor saved in DORMANT status with zero operational access.'
            : res.message || 'Designated Successor saved in DORMANT status with zero operational access.',
        });
        setSuccessorEmailInput('');
        setSuccessorNoteInput('');
        await refreshCreatorContinuity();
      } else {
        setContinuityFeedback({ type: 'error', text: res.message || res.error || 'Nomination failed.' });
      }
    } finally {
      setContinuityBusy(false);
    }
  };

  const handleRevokeSuccessor = async () => {
    setContinuityFeedback(null);
    setContinuityBusy(true);
    try {
      const res = await revokeDesignatedSuccessorViaSupabase(revokeReasonInput);
      if (res.success) {
        setContinuityFeedback({ type: 'success', text: res.message || 'Designated Successor revoked.' });
        setShowRevokeConfirm(false);
        setRevokeReasonInput('');
        setShowTransferPanel(false);
        await refreshCreatorContinuity();
      } else {
        setContinuityFeedback({ type: 'error', text: res.message || res.error || 'Revocation failed.' });
      }
    } finally {
      setContinuityBusy(false);
    }
  };

  const handleVerifyFreshMfa = async () => {
    setContinuityFeedback(null);
    setMfaVerifying(true);
    try {
      const res = await verifyFreshMfaChallengeViaSupabase(mfaCodeInput);
      if (res.success) {
        setMfaCodeInput('');
        setContinuityFeedback({
          type: 'success',
          text: 'Fresh MFA (AAL2) verified for the next 10 minutes. You may now confirm the transfer.',
        });
        await refreshCreatorContinuity();
      } else {
        setContinuityFeedback({ type: 'error', text: res.error || 'Fresh MFA verification failed.' });
      }
    } finally {
      setMfaVerifying(false);
    }
  };

  const handleVoluntaryTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setContinuityFeedback(null);
    setContinuityBusy(true);
    try {
      const res = await transferCreatorAuthorityVoluntaryViaSupabase(
        transferEmailConfirm,
        transferPhraseInput,
        transferReasonInput
      );
      if (res.success) {
        setContinuityFeedback({ type: 'success', text: res.message || 'Creator authority transferred atomically.' });
        setShowTransferPanel(false);
        setTransferEmailConfirm('');
        setTransferPhraseInput('');
        setTransferReasonInput('');
        await refreshCreatorContinuity();
        onCreatorAuthorityChanged?.();
      } else {
        setContinuityFeedback({ type: 'error', text: res.message || res.error || 'Transfer blocked by server.' });
      }
    } finally {
      setContinuityBusy(false);
    }
  };

  const [emailInput, setEmailInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [roleInput, setRoleInput] = useState<CountryStudioTeamRole>('curator');
  const [isSendingInvite, setIsSendingInvite] = useState(false);

  const [roster, setRoster] = useState<CountryTeamRosterMember[]>([]);
  const [sentInvitations, setSentInvitations] = useState<PersistedSentInvitation[]>([]);
  const [isLoadingRoster, setIsLoadingRoster] = useState(false);
  const [localPendingInvites, setLocalPendingInvites] = useState<WizardPendingInviteDraft[]>([]);
  const pendingInvites = controlledPendingInvites ?? localPendingInvites;

  // Refs prevent unstable parent callbacks or array identities from causing React update loops
  const pendingInvitesRef = useRef<WizardPendingInviteDraft[]>(pendingInvites);
  pendingInvitesRef.current = pendingInvites;

  const onPendingInvitesChangeRef = useRef(onPendingInvitesChange);
  onPendingInvitesChangeRef.current = onPendingInvitesChange;

  const onTeamChangedRef = useRef(onTeamChanged);
  onTeamChangedRef.current = onTeamChanged;

  const lastReportedSummaryRef = useRef<string>('');

  const setPendingInvites = useCallback(
    (updater: (prev: WizardPendingInviteDraft[]) => WizardPendingInviteDraft[]) => {
      if (onPendingInvitesChangeRef.current) {
        onPendingInvitesChangeRef.current(updater(pendingInvitesRef.current));
      } else {
        setLocalPendingInvites(updater);
      }
    },
    []
  );

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [inspectRoleId, setInspectRoleId] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [dispatchingEmail, setDispatchingEmail] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'warning' | 'error';
    headline: string;
    detail?: string;
  } | null>(null);

  // Preserved batch JSON import drawer (IDEMO-country-team-v1)
  const [showBatchImport, setShowBatchImport] = useState(false);
  const [batchJsonText, setBatchJsonText] = useState('');
  const [batchPreview, setBatchPreview] = useState<any | null>(null);
  const [batchConfirmChecked, setBatchConfirmChecked] = useState(false);
  const [isBatchBusy, setIsBatchBusy] = useState(false);
  const batchFileInputRef = useRef<HTMLInputElement | null>(null);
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

  const canProvisionTeam = backendCaps.teamProvisioningRpcReady;
  const canDispatchInvites =
    backendCaps.teamProvisioningRpcReady && backendCaps.teamInviteFunctionReady;

  const refreshRoster = useCallback(async () => {
    if (!cc || !canManageTeam || !backendCaps.teamProvisioningRpcReady) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setIsLoadingRoster(true);
    try {
      const res = await listCountryTeamMembersViaSupabase(supabase as any, cc);
      if (res.success) {
        setRoster(res.members);
        setSentInvitations(res.sentInvitations || []);
      }
    } finally {
      setIsLoadingRoster(false);
    }
  }, [cc, canManageTeam, backendCaps.teamProvisioningRpcReady]);

  const handleSetCountrySuperAdmin = async (
    targetEmail: string,
    active: boolean,
    canPublishPublic: boolean
  ) => {
    if (!isCreator || !cc) return;
    const cleanEmail = targetEmail.trim().toLowerCase();
    if (!cleanEmail) {
      setCsaFeedback({ type: 'error', text: 'Enter the verified account email of the Country Super Admin.' });
      return;
    }
    setCsaBusy(true);
    setCsaFeedback(null);
    try {
      const res = await setCountrySuperAdminViaSupabase({
        countryCode: cc,
        targetEmail: cleanEmail,
        active,
        canPublishPublic: isTestCountry ? false : canPublishPublic,
        notes: csaNotesInput.trim() || undefined,
      });
      if (res.success) {
        setCsaFeedback({
          type: 'success',
          text:
            res.message ||
            (active
              ? `Appointed ${cleanEmail} as Country Super Admin for ${countryName}.`
              : `Revoked Country Super Admin authority for ${cleanEmail} in ${countryName}.`),
        });
        if (active) {
          setCsaEmailInput('');
          setCsaNotesInput('');
        }
        await refreshRoster();
        onCreatorAuthorityChanged?.();
      } else {
        setCsaFeedback({
          type: 'error',
          text: res.message || res.error || 'Could not update Country Super Admin appointment.',
        });
      }
    } finally {
      setCsaBusy(false);
    }
  };

  const handleToggleFranchisePublishEntitlement = async (nextAllowed: boolean) => {
    if (!isCreator || !cc || isTestCountry) return;
    setEntitlementBusy(true);
    setCsaFeedback(null);
    try {
      const res = await setCountryPublishEntitlementViaSupabase({
        countryCode: cc,
        allowFranchiseDirectPublish: nextAllowed,
        reason: nextAllowed
          ? `Creator enabled LIVE franchise publishing for ${cc}`
          : `Creator disabled LIVE franchise publishing for ${cc}`,
      });
      if (res.success) {
        setFranchisePublishFlag(Boolean(res.allowFranchiseDirectPublish));
        setCsaFeedback({
          type: 'success',
          text:
            res.message ||
            (nextAllowed
              ? `LIVE direct franchise publishing enabled for ${countryName}.`
              : `LIVE direct franchise publishing disabled for ${countryName}.`),
        });
        onCreatorAuthorityChanged?.();
      } else {
        setCsaFeedback({
          type: 'error',
          text: res.message || res.error || 'Could not update country publish entitlement.',
        });
      }
    } finally {
      setEntitlementBusy(false);
    }
  };

  useEffect(() => {
    void refreshRoster();
  }, [refreshRoster]);

  useEffect(() => {
    const activeCount = roster.filter((m) => m.is_active).length;
    const revokedCount = roster.filter((m) => !m.is_active).length;
    const rosterEmailsSet = new Set(roster.map((m) => m.email.toLowerCase()));
    const visibleSent = sentInvitations.filter((s) => !rosterEmailsSet.has(s.email.toLowerCase()));
    const sentEmailsSet = new Set(visibleSent.map((s) => s.email.toLowerCase()));
    const visiblePrepared = pendingInvites.filter(
      (p) => !rosterEmailsSet.has(p.email.toLowerCase()) && !sentEmailsSet.has(p.email.toLowerCase())
    );
    const sig = `${activeCount}|${visibleSent.length}|${visiblePrepared.length}|${revokedCount}`;
    if (sig !== lastReportedSummaryRef.current) {
      lastReportedSummaryRef.current = sig;
      onTeamChangedRef.current?.({
        active: activeCount,
        sent: visibleSent.length,
        prepared: visiblePrepared.length,
        revoked: revokedCount,
      });
    }
  }, [roster, sentInvitations, pendingInvites]);

  const selectedRoleDef = getStudioRolePlainDefinition(roleInput);

  const handleSendSingleInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!canDispatchInvites) return;
    if (!canManageTeam) {
      setFeedback({
        type: 'error',
        headline: 'Country Super Admin or Global Creator permission is required to invite country team members.',
      });
      return;
    }

    const email = emailInput.trim().toLowerCase();
    const displayName = nameInput.trim() || email.split('@')[0]?.replace(/[._-]+/g, ' ') || email;

    const singlePayload: CountryStudioTeamConfigV1 = {
      format: 'IDEMO-country-team-v1',
      countryCode: cc,
      credentialSetupPolicy: 'individual_supabase_auth_invite_required',
      defaultPublicationAuthority: false,
      description: `Individual invitation for ${countryName}`,
      members: [
        {
          email,
          assignedRole: roleInput,
          displayName,
          notes: `Invited via Studio Team & access (${selectedRoleDef.label})`,
        },
      ],
    };

    const localCheck = validateCountryTeamConfigLocally(cc, singlePayload);
    if (!localCheck.valid) {
      const first = translateValidationIssueToPlainEnglish(localCheck.blockingErrors[0] || {});
      setFeedback({
        type: 'error',
        headline: first.headline,
        detail: first.fixInstruction,
      });
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setFeedback({
        type: 'error',
        headline: 'Studio is not connected to the server right now.',
        detail: 'Check your connection and try again.',
      });
      return;
    }

    setIsSendingInvite(true);
    try {
      const previewRes = await previewCountryTeamProvisioningViaSupabase(
        supabase as any,
        cc,
        singlePayload
      );
      const previewData = previewRes.data as any;

      if (previewRes.error || !previewData?.success) {
        const msg = translateValidationIssueToPlainEnglish({
          email,
          code: previewData?.error || 'PREVIEW_FAILED',
          message: previewRes.error || previewData?.error,
        });
        setFeedback({ type: 'error', headline: msg.headline, detail: msg.fixInstruction });
        return;
      }

      if (!previewData.valid) {
        const firstErr = (previewData.blocking_errors || [])[0] || {};
        const msg = translateValidationIssueToPlainEnglish({
          email,
          code: firstErr.code,
          message: firstErr.message,
        });
        setFeedback({ type: 'error', headline: msg.headline, detail: msg.fixInstruction });
        return;
      }

      const itemRow = (previewData.items || [])[0];
      if (previewData.ready_to_apply) {
        const applyRes = await applyCountryTeamProvisioningViaSupabase(
          supabase as any,
          cc,
          singlePayload
        );
        const applyData = applyRes.data as any;
        if (applyRes.error || !applyData?.success || !applyData?.applied) {
          setFeedback({
            type: 'error',
            headline: 'Could not activate this team member.',
            detail: applyRes.error || applyData?.error || 'Please try again.',
          });
          return;
        }
        // Remove from pending invites if previously staged
        setPendingInvites((prev) => prev.filter((p) => p.email.toLowerCase() !== email));
        setEmailInput('');
        setNameInput('');
        await refreshRoster();
        setFeedback({
          type: 'success',
          headline: `${displayName} now has ${selectedRoleDef.label} access for ${countryName}.`,
          detail: 'Access is limited to this country only, with public publishing kept off.',
        });
      } else if (itemRow?.status === 'invite_required') {
        // Dispatch individual Supabase Auth invitation strictly server-side (never exposes credentials)
        const formattedName = displayName
          .split(' ')
          .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
          .join(' ');

        const dispatchRes = await dispatchCountryTeamInvitationViaEdgeFunction(supabase as any, {
          countryCode: cc,
          email,
          displayName: formattedName || email,
          assignedRole: roleInput,
        });

        if (dispatchRes.status === 'sent') {
          setPendingInvites((prev) => prev.filter((p) => p.email.toLowerCase() !== email));
          setEmailInput('');
          setNameInput('');
          await refreshRoster();
          setFeedback({
            type: 'success',
            headline: `Invitation sent to ${email} (${selectedRoleDef.label}).`,
            detail:
              'They received a personal sign-in link to set their own password. Their status stays Sent until they join and are activated.',
          });
        } else if (dispatchRes.status === 'error') {
          setFeedback({
            type: 'error',
            headline: `Could not send invitation to ${email}.`,
            detail: dispatchRes.message || dispatchRes.error,
          });
        } else {
          // Delivery service unavailable: honestly stage as Prepared (never falsely claim Sent)
          setPendingInvites((prev) => {
            const filtered = prev.filter((p) => p.email.toLowerCase() !== email);
            return [
              ...filtered,
              {
                email,
                displayName: formattedName || email,
                assignedRole: roleInput,
                status: 'prepared',
                preparedAt: new Date().toISOString(),
                lastError: dispatchRes.message || dispatchRes.error,
              },
            ];
          });
          setEmailInput('');
          setNameInput('');
          setFeedback({
            type: 'warning',
            headline: `Invitation prepared for ${email} (${selectedRoleDef.label}) — not sent yet.`,
            detail:
              dispatchRes.message ||
              'The server invitation service was unavailable. Use “Send invitation now” from the menu beside their name once delivery is ready.',
          });
        }
      }
    } finally {
      setIsSendingInvite(false);
    }
  };

  const handleDispatchPreparedInvite = async (invite: WizardPendingInviteDraft) => {
    if (!canManageTeam || !backendCaps.teamInviteFunctionReady) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setDispatchingEmail(invite.email);
    setOpenMenuId(null);
    setFeedback(null);
    try {
      const dispatchRes = await dispatchCountryTeamInvitationViaEdgeFunction(supabase as any, {
        countryCode: cc,
        email: invite.email,
        displayName: invite.displayName,
        assignedRole: invite.assignedRole,
      });
      if (dispatchRes.status === 'sent') {
        setPendingInvites((prev) => prev.filter((p) => p.email.toLowerCase() !== invite.email.toLowerCase()));
        await refreshRoster();
        setFeedback({
          type: 'success',
          headline: `Invitation sent to ${invite.email}.`,
          detail: 'Personal sign-in invitation dispatched securely through the server.',
        });
      } else {
        setFeedback({
          type: 'warning',
          headline: `Invitation for ${invite.email} remains Prepared.`,
          detail: dispatchRes.message || dispatchRes.error || 'Please try again when email delivery is available.',
        });
      }
    } finally {
      setDispatchingEmail(null);
    }
  };

  const handleCancelSentInvite = async (invite: PersistedSentInvitation) => {
    if (!canManageTeam || !backendCaps.teamInviteFunctionReady) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setDispatchingEmail(invite.email);
    setOpenMenuId(null);
    setFeedback(null);
    try {
      const res = await cancelCountryTeamInvitationViaEdgeFunction(supabase as any, cc, invite.email);
      if (res.success) {
        await refreshRoster();
        setFeedback({
          type: 'success',
          headline: `Pending invitation cancelled for ${invite.display_name || invite.email}.`,
          detail: 'Recorded in the audit log.',
        });
      } else {
        setFeedback({
          type: 'error',
          headline: `Could not cancel invitation for ${invite.email}.`,
          detail: res.error,
        });
      }
    } finally {
      setDispatchingEmail(null);
    }
  };

  const handleRevoke = async (member: CountryTeamRosterMember) => {
    if (!canManageTeam || !canProvisionTeam) return;
    if (member.assigned_role === 'country_super_admin' && !isCreator) {
      setFeedback({
        type: 'error',
        headline: 'Country Super Admin appointments are managed exclusively by the Global Creator.',
      });
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setRevokingId(member.auth_user_id);
    setOpenMenuId(null);
    setFeedback(null);
    try {
      const { data, error } = await revokeCountryTeamAccessViaSupabase(
        supabase as any,
        cc,
        member.auth_user_id,
        `Revoked via Team & access (${member.email})`
      );
      const res = data as any;
      if (error || !res?.success) {
        setFeedback({
          type: 'error',
          headline: `Could not revoke access for ${member.display_name || member.email}.`,
          detail: error || res?.error,
        });
      } else {
        await refreshRoster();
        setFeedback({
          type: 'success',
          headline: `Access revoked for ${member.display_name || member.email}.`,
          detail: `They can no longer open ${countryName} in Studio. This change has been recorded in the audit log.`,
        });
      }
    } finally {
      setRevokingId(null);
    }
  };

  const handleBatchPreview = async () => {
    if (!canProvisionTeam) return;
    setFeedback(null);
    setBatchPreview(null);
    setBatchConfirmChecked(false);
    let parsed: unknown;
    try {
      parsed = JSON.parse(batchJsonText);
    } catch {
      setFeedback({
        type: 'error',
        headline: 'The team file could not be read.',
        detail: 'Check that the uploaded file is valid JSON matching IDEMO-country-team-v1.',
      });
      return;
    }
    const localRes = validateCountryTeamConfigLocally(cc, parsed);
    if (!localRes.valid) {
      const first = translateValidationIssueToPlainEnglish(localRes.blockingErrors[0] || {});
      setFeedback({ type: 'error', headline: first.headline, detail: first.fixInstruction });
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setIsBatchBusy(true);
    try {
      const { data, error } = await previewCountryTeamProvisioningViaSupabase(
        supabase as any,
        cc,
        parsed as CountryStudioTeamConfigV1
      );
      if (error || !(data as any)?.valid) {
        const firstErr = ((data as any)?.blocking_errors || [])[0] || { message: error };
        const msg = translateValidationIssueToPlainEnglish(firstErr);
        setFeedback({ type: 'error', headline: msg.headline, detail: msg.fixInstruction });
      } else {
        setBatchPreview(data);
      }
    } finally {
      setIsBatchBusy(false);
    }
  };

  const handleBatchApply = async () => {
    if (!canProvisionTeam || !batchConfirmChecked || !batchPreview?.ready_to_apply) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setIsBatchBusy(true);
    try {
      const parsed = JSON.parse(batchJsonText) as CountryStudioTeamConfigV1;
      const { data, error } = await applyCountryTeamProvisioningViaSupabase(
        supabase as any,
        cc,
        parsed
      );
      const res = data as any;
      if (error || !res?.applied) {
        setFeedback({
          type: 'error',
          headline: 'Could not apply team file.',
          detail: error || res?.message || res?.error,
        });
      } else {
        setBatchPreview(null);
        setBatchJsonText('');
        setBatchConfirmChecked(false);
        setShowBatchImport(false);
        await refreshRoster();
        setFeedback({
          type: 'success',
          headline: `Team access updated for ${countryName}.`,
          detail: `Added ${res.created ?? 0} and updated ${res.updated ?? 0} country-scoped team member(s) with publishing off.`,
        });
      }
    } finally {
      setIsBatchBusy(false);
    }
  };

  // Combine authoritative DB roster (Active / Revoked), persisted server-dispatched Sent invitations,
  // and any local-only Prepared drafts that have not yet been sent.
  const rosterEmails = new Set(roster.map((r) => r.email.toLowerCase()));
  const visibleSentInvites = sentInvitations.filter(
    (s) => !rosterEmails.has(s.email.toLowerCase())
  );
  const sentEmails = new Set(visibleSentInvites.map((s) => s.email.toLowerCase()));
  const visiblePreparedInvites = pendingInvites.filter(
    (p) => !rosterEmails.has(p.email.toLowerCase()) && !sentEmails.has(p.email.toLowerCase())
  );
  const activeCount = roster.filter((m) => m.is_active).length;
  const revokedCount = roster.filter((m) => !m.is_active).length;

  return (
    <div
      data-testid="studio-team-access-section"
      className="space-y-6 font-sans text-[#2D3025]"
    >
      {/* Standalone Header (matches Render 03) */}
      {!embeddedInWizard && (
        <div className="space-y-1.5">
          {onBackToWorkspace && (
            <button
              type="button"
              onClick={onBackToWorkspace}
              className="inline-flex items-center gap-1 text-sm font-medium text-[#800020] hover:text-[#600018] transition-colors cursor-pointer mb-1"
            >
              <ChevronLeft size={16} />
              <span>Workspace</span>
            </button>
          )}
          <h1 className="font-serif text-[32px] sm:text-[36px] font-bold tracking-tight text-[#2D3025] leading-tight">
            Team &amp; access
          </h1>
          <p className="text-[15px] text-[#5B5D51]">
            Manage who can work on {countryName}.
          </p>
        </div>
      )}

      {/* Undeployed Backend Safeguard Banner */}
      {backendCaps.checked && (!canProvisionTeam || !canDispatchInvites) && (
        <div
          data-testid="team-backend-pending-notice"
          className="px-4 py-3.5 rounded-2xl bg-[#F5F3EC] border border-[#DDD8CC] text-sm text-[#3F4136] flex items-start gap-2.5"
        >
          <Lock size={16} className="text-[#800020] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-semibold text-[#1F2119]">
              Team invitation &amp; access actions are disabled until backend deployment
            </p>
            <p className="text-xs text-[#4A4C40]">
              {!canProvisionTeam
                ? 'Package 2A.3 team database functions and server-side invitation delivery are not deployed in this environment yet. No real invitations can be sent.'
                : 'Server-side email invitation delivery is not deployed in this environment yet. Sending invitations remains disabled.'}
            </p>
          </div>
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          data-testid="team-action-feedback"
          role="status"
          className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${
            feedback.type === 'success'
              ? 'bg-[#EEF4E8] border-[#C9DAB8] text-[#2D451F]'
              : feedback.type === 'warning'
                ? 'bg-[#FAF3DF] border-[#E7D39B] text-[#6B4B10]'
                : 'bg-[#FBECEC] border-[#EAC2C2] text-[#7D1821]'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            {feedback.type === 'success' ? (
              <CheckCircle2 size={18} className="shrink-0 mt-0.5 text-[#4E6932]" />
            ) : (
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
            )}
            <div className="space-y-0.5 text-sm">
              <p className="font-semibold">{feedback.headline}</p>
              {feedback.detail && <p className="text-[13px] opacity-90">{feedback.detail}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notice"
            className="p-1 rounded-lg hover:bg-black/5 cursor-pointer shrink-0"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Card 1: Invite a team member (matches Render 03) */}
      <form
        onSubmit={handleSendSingleInvitation}
        className="bg-white border border-[#E4E0D6] rounded-2xl p-5 sm:p-6 space-y-5 shadow-[0_1px_2px_rgba(45,48,37,0.03)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-[22px] font-bold text-[#2D3025] tracking-tight">
            Invite a team member
          </h2>
          {isSuperAdmin && (
            <button
              type="button"
              data-testid="toggle-batch-team-import-btn"
              onClick={() => setShowBatchImport((prev) => !prev)}
              className="text-xs font-semibold text-[#5D6B3C] hover:text-[#2D3025] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileJson size={14} />
              <span>{showBatchImport ? 'Hide team file import' : 'Import team file'}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-5 space-y-1.5">
            <label
              htmlFor={`team-email-${cc}`}
              className="block text-[11px] font-bold uppercase tracking-[0.09em] text-[#3F4136]"
            >
              EMAIL ADDRESS
            </label>
            <input
              id={`team-email-${cc}`}
              data-testid="team-invite-email-input"
              type="email"
              required
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="name@example.com"
              className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#D7D3C7] focus:border-[#800020] text-sm text-[#2D3025] placeholder:text-[#8C8A7D] outline-none transition-colors"
            />
          </div>

          <div className="md:col-span-3 space-y-1.5">
            <label
              htmlFor={`team-name-${cc}`}
              className="block text-[11px] font-semibold uppercase tracking-[0.09em] text-[#5B5D51]"
            >
              FULL NAME (OPTIONAL)
            </label>
            <input
              id={`team-name-${cc}`}
              data-testid="team-invite-name-input"
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Elena Ruiz"
              className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#D7D3C7] focus:border-[#800020] text-sm text-[#2D3025] placeholder:text-[#8C8A7D] outline-none transition-colors"
            />
          </div>

          <div className="md:col-span-4 space-y-1.5">
            <label
              htmlFor={`team-role-${cc}`}
              className="block text-[11px] font-semibold uppercase tracking-[0.09em] text-[#5B5D51]"
            >
              ROLE
            </label>
            <select
              id={`team-role-${cc}`}
              data-testid="team-invite-role-select"
              value={roleInput}
              onChange={(e) => setRoleInput(e.target.value as CountryStudioTeamRole)}
              className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#D7D3C7] focus:border-[#800020] text-sm font-medium text-[#2D3025] outline-none cursor-pointer transition-colors"
            >
              {STUDIO_TEAM_ROLES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Plain-English Role Explanation */}
        <div
          data-testid="team-role-explanation"
          className="px-4 py-3 rounded-xl bg-[#FAF9F5] border border-[#EAE6DC] text-[13px] text-[#4A4C40] flex items-start gap-2.5"
        >
          <Info size={16} className="text-[#5D6B3C] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-semibold text-[#2D3025]">{selectedRoleDef.label}:</span>{' '}
            <span>{selectedRoleDef.shortSummary}</span>
            <p className="text-xs text-[#6B6D61] mt-0.5">
              Each colleague receives a personal sign-in setup — no shared passwords are ever used.
            </p>
          </div>
        </div>

        {/* Bottom Guarantee Bar + Oxblood Send Invitation Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
          <div className="flex flex-wrap items-center gap-5 text-sm text-[#2D3025]">
            <span className="inline-flex items-center gap-2 font-medium">
              <span className="w-5 h-5 rounded-md bg-[#800020] text-white flex items-center justify-center shrink-0">
                <Check size={13} strokeWidth={3} />
              </span>
              <span>{countryName} only</span>
            </span>

            <span className="inline-flex items-center gap-2 text-[#4A4C40] font-medium">
              <Lock size={15} className="text-[#5B5D51] shrink-0" />
              <span>Publishing off</span>
            </span>
          </div>

          <button
            type="submit"
            data-testid="send-team-invitation-btn"
            disabled={
              isSendingInvite || !emailInput.trim() || !canManageTeam || !canDispatchInvites
            }
            title={
              !canDispatchInvites
                ? 'Disabled until Package 2A.3 team database functions and invitation service are deployed'
                : undefined
            }
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#800020] hover:bg-[#6A001A] active:bg-[#570015] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
          >
            <Mail size={16} />
            <span>
              {isSendingInvite
                ? 'Sending invitation...'
                : !canDispatchInvites
                  ? 'Send invitation (backend pending)'
                  : 'Send invitation'}
            </span>
          </button>
        </div>

        {/* Optional Batch Team File Import (100% IDEMO-country-team-v1 compatibility) */}
        {showBatchImport && (
          <div className="pt-4 border-t border-[#EAE6DC] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#5B5D51]">
                Upload a saved team list file to invite multiple colleagues for {countryName} at once.
              </p>
              <div>
                <input
                  ref={batchFileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  data-testid="team-batch-file-input"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      setBatchJsonText(typeof reader.result === 'string' ? reader.result : '');
                      setBatchPreview(null);
                    };
                    reader.readAsText(file);
                  }}
                />
                <button
                  type="button"
                  onClick={() => batchFileInputRef.current?.click()}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#FAF9F5] border border-[#D7D3C7] hover:border-[#2D3025] text-xs font-semibold text-[#2D3025] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload size={13} />
                  <span>Choose file</span>
                </button>
              </div>
            </div>

            <textarea
              rows={4}
              value={batchJsonText}
              onChange={(e) => {
                setBatchJsonText(e.target.value);
                setBatchPreview(null);
              }}
              placeholder={`Paste your ${countryName} team file here...`}
              className="w-full p-3 rounded-xl bg-[#FAF9F5] border border-[#D7D3C7] font-mono text-xs text-[#2D3025] outline-none"
            />

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={isBatchBusy || !batchJsonText.trim() || !canProvisionTeam}
                onClick={() => void handleBatchPreview()}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2D3025] text-white text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Check team file
              </button>

              {batchPreview?.valid && batchPreview?.ready_to_apply && (
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 text-xs text-[#2D3025] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={batchConfirmChecked}
                      onChange={(e) => setBatchConfirmChecked(e.target.checked)}
                      className="accent-[#800020] w-4 h-4"
                    />
                    <span>Confirm {batchPreview.summary?.total ?? 0} country-only roles (publishing off)</span>
                  </label>
                  <button
                    type="button"
                    disabled={!batchConfirmChecked || isBatchBusy || !canProvisionTeam}
                    onClick={() => void handleBatchApply()}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#800020] text-white text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    Apply team roles
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </form>

      {/* Card 2: Country Team Roster (matches Render 03 with 4 explicit states) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-[23px] font-bold text-[#1F2119] tracking-tight">
            {countryName} team
          </h2>
          <span
            data-testid="team-roster-counts-summary"
            className="text-xs font-medium text-[#4A4C40] tabular-nums"
          >
            {activeCount} active
            {visibleSentInvites.length > 0 ? ` · ${visibleSentInvites.length} sent` : ''}
            {visiblePreparedInvites.length > 0 ? ` · ${visiblePreparedInvites.length} prepared` : ''}
            {revokedCount > 0 ? ` · ${revokedCount} revoked` : ''}
          </span>
        </div>

        <div
          data-testid="country-team-roster-list"
          className="bg-white border border-[#DFDBD0] rounded-2xl divide-y divide-[#ECE8DE] shadow-[0_1px_2px_rgba(45,48,37,0.03)]"
        >
          {isLoadingRoster &&
            roster.length === 0 &&
            visibleSentInvites.length === 0 &&
            visiblePreparedInvites.length === 0 && (
              <div className="p-6 text-sm text-[#4A4C40]">Loading team members...</div>
            )}

          {!isLoadingRoster &&
            roster.length === 0 &&
            visibleSentInvites.length === 0 &&
            visiblePreparedInvites.length === 0 && (
              <div className="p-8 text-center space-y-1.5">
                <p className="font-serif text-lg font-bold text-[#2D3025]">
                  No team members added for {countryName} yet
                </p>
                <p className="text-sm text-[#4A4C40]">
                  Invite your Editorial Lead, Curator, Partner Manager, Translator, and Release Manager above.
                </p>
              </div>
            )}

          {/* Live Postgres Roster Rows */}
          {roster.map((member, idx) => {
            const roleDef = getStudioRolePlainDefinition(member.assigned_role);
            const rowKey = member.auth_user_id;
            const tone = AVATAR_TONES[idx % AVATAR_TONES.length];
            const menuOpen = openMenuId === rowKey;

            return (
              <div
                key={rowKey}
                data-testid={`team-member-row-${member.assigned_role}`}
                className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div
                    className={`w-11 h-11 rounded-full flex items-center justify-center font-serif font-bold text-sm shrink-0 ${tone}`}
                  >
                    {initialsForName(member.display_name, member.email)}
                  </div>
                  <div className="min-w-0 sm:w-[210px] shrink-0">
                    <p className="font-serif text-[17px] font-bold text-[#2D3025] leading-snug truncate">
                      {member.display_name || member.email}
                    </p>
                    <p className="text-xs text-[#6B6D61] truncate">{member.email}</p>
                  </div>

                  <span className="hidden sm:inline-block h-6 w-px bg-[#DFDBD0] mx-2 shrink-0" />

                  <div className="min-w-0 flex-1">
                    <span className="text-sm font-medium text-[#2D3025]">{roleDef.label}</span>
                    <span className="hidden md:inline text-xs text-[#7B7D6F] ml-2">
                      · {member.can_publish_public ? 'Publishing enabled' : 'Publishing off'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                  {member.is_active ? (
                    <span
                      data-testid={`team-status-${member.assigned_role}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EBF2E4] text-[#3B5728] text-xs font-semibold"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#5D823C]" />
                      Active
                    </span>
                  ) : (
                    <span
                      data-testid={`team-status-${member.assigned_role}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FBEAEA] text-[#800020] text-xs font-semibold"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#800020]" />
                      Revoked
                    </span>
                  )}

                  <div className="relative">
                    <button
                      type="button"
                      data-testid={`team-member-menu-${member.assigned_role}`}
                      aria-label={`Manage ${member.display_name || member.email}`}
                      onClick={() => setOpenMenuId(menuOpen ? null : rowKey)}
                      className="min-w-[40px] min-h-[40px] rounded-xl text-[#5B5D51] hover:text-[#2D3025] hover:bg-[#FAF9F5] flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <MoreHorizontal size={18} />
                    </button>

                    {menuOpen && (
                      <div className="absolute right-0 mt-1 w-52 bg-white border border-[#DFDBD0] rounded-xl shadow-lg py-1.5 z-20 text-sm">
                        <button
                          type="button"
                          onClick={() => {
                            setInspectRoleId(member.assigned_role);
                            setOpenMenuId(null);
                          }}
                          className="w-full text-left px-3.5 py-2 hover:bg-[#FAF9F5] text-[#2D3025] flex items-center gap-2 cursor-pointer"
                        >
                          <ShieldCheck size={15} className="text-[#5D6B3C]" />
                          <span>View permissions</span>
                        </button>
                        {member.is_active &&
                          canManageTeam &&
                          (member.assigned_role !== 'country_super_admin' || isCreator) && (
                            <button
                              type="button"
                              data-testid={`revoke-member-btn-${member.assigned_role}`}
                              disabled={revokingId === member.auth_user_id || !canProvisionTeam}
                              onClick={() => void handleRevoke(member)}
                              className="w-full text-left px-3.5 py-2 hover:bg-[#FBECEC] text-[#800020] font-medium flex items-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                            >
                              <Ban size={15} />
                              <span>
                                {revokingId === member.auth_user_id ? 'Revoking...' : 'Revoke access'}
                              </span>
                            </button>
                          )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Server-Dispatched Invitations (Persisted Sent State — Awaiting Personal Setup) */}
          {visibleSentInvites.map((invite, idx) => {
            const roleDef = getStudioRolePlainDefinition(invite.assigned_role);
            const tone = AVATAR_TONES[(roster.length + idx) % AVATAR_TONES.length];
            const rowKey = `sent-${invite.email}`;
            const menuOpen = openMenuId === rowKey;

            return (
              <div
                key={rowKey}
                data-testid={`team-sent-row-${invite.assigned_role}`}
                className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div
                    className={`w-11 h-11 rounded-full flex items-center justify-center font-serif font-bold text-sm shrink-0 ${tone}`}
                  >
                    {initialsForName(invite.display_name, invite.email)}
                  </div>
                  <div className="min-w-0 sm:w-[210px] shrink-0">
                    <p className="font-serif text-[17px] font-bold text-[#1F2119] leading-snug truncate">
                      {invite.display_name || invite.email}
                    </p>
                    <p className="text-xs text-[#55574B] truncate">{invite.email}</p>
                  </div>

                  <span className="hidden sm:inline-block h-6 w-px bg-[#DFDBD0] mx-2 shrink-0" />

                  <div className="min-w-0 flex-1">
                    <span className="text-sm font-medium text-[#2D3025]">{roleDef.label}</span>
                    <span className="hidden md:inline text-xs text-[#6B6D61] ml-2">
                      · Personal invitation sent
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                  <span
                    data-testid={`team-status-sent-${invite.assigned_role}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FAF0D7] text-[#7A510E] text-xs font-semibold"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#C48B22]" />
                    Sent
                  </span>

                  <div className="relative">
                    <button
                      type="button"
                      data-testid={`team-sent-menu-${invite.assigned_role}`}
                      aria-label={`Manage sent invitation for ${invite.display_name || invite.email}`}
                      onClick={() => setOpenMenuId(menuOpen ? null : rowKey)}
                      className="min-w-[40px] min-h-[40px] rounded-xl text-[#4A4C40] hover:text-[#2D3025] hover:bg-[#FAF9F5] flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <MoreHorizontal size={18} />
                    </button>
                    {menuOpen && (
                      <div className="absolute right-0 mt-1 w-52 bg-white border border-[#DFDBD0] rounded-xl shadow-lg py-1.5 z-20 text-sm">
                        <button
                          type="button"
                          onClick={() => {
                            setInspectRoleId(invite.assigned_role);
                            setOpenMenuId(null);
                          }}
                          className="w-full text-left px-3.5 py-2 hover:bg-[#FAF9F5] text-[#2D3025] cursor-pointer"
                        >
                          View permissions
                        </button>
                        {canManageTeam && (
                          <button
                            type="button"
                            data-testid={`cancel-sent-invite-btn-${invite.assigned_role}`}
                            disabled={
                              dispatchingEmail === invite.email ||
                              !backendCaps.teamInviteFunctionReady
                            }
                            onClick={() => void handleCancelSentInvite(invite)}
                            className="w-full text-left px-3.5 py-2 hover:bg-[#FBECEC] text-[#800020] font-medium cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                          >
                            Cancel invitation
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Locally Prepared Invitations (Not Yet Dispatched — e.g. Delivery Provider Unavailable) */}
          {visiblePreparedInvites.map((invite, idx) => {
            const roleDef = getStudioRolePlainDefinition(invite.assignedRole);
            const tone = AVATAR_TONES[(roster.length + visibleSentInvites.length + idx) % AVATAR_TONES.length];
            const rowKey = `prepared-${invite.email}`;
            const menuOpen = openMenuId === rowKey;

            return (
              <div
                key={rowKey}
                data-testid={`team-prepared-row-${invite.assignedRole}`}
                className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div
                    className={`w-11 h-11 rounded-full flex items-center justify-center font-serif font-bold text-sm shrink-0 ${tone}`}
                  >
                    {initialsForName(invite.displayName, invite.email)}
                  </div>
                  <div className="min-w-0 sm:w-[210px] shrink-0">
                    <p className="font-serif text-[17px] font-bold text-[#1F2119] leading-snug truncate">
                      {invite.displayName}
                    </p>
                    <p className="text-xs text-[#55574B] truncate">{invite.email}</p>
                  </div>

                  <span className="hidden sm:inline-block h-6 w-px bg-[#DFDBD0] mx-2 shrink-0" />

                  <div className="min-w-0 flex-1">
                    <span className="text-sm font-medium text-[#2D3025]">{roleDef.label}</span>
                    <span className="hidden md:inline text-xs text-[#6B6D61] ml-2">
                      · Not sent yet (staged locally)
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                  <span
                    data-testid={`team-status-prepared-${invite.assignedRole}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EFECE3] text-[#4A4C40] text-xs font-semibold"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#7B7D6F]" />
                    Prepared
                  </span>

                  <div className="relative">
                    <button
                      type="button"
                      data-testid={`team-prepared-menu-${invite.assignedRole}`}
                      aria-label={`Manage prepared invitation for ${invite.displayName}`}
                      onClick={() => setOpenMenuId(menuOpen ? null : rowKey)}
                      className="min-w-[40px] min-h-[40px] rounded-xl text-[#4A4C40] hover:text-[#2D3025] hover:bg-[#FAF9F5] flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <MoreHorizontal size={18} />
                    </button>
                    {menuOpen && (
                      <div className="absolute right-0 mt-1 w-52 bg-white border border-[#DFDBD0] rounded-xl shadow-lg py-1.5 z-20 text-sm">
                        {canManageTeam && (
                          <button
                            type="button"
                            data-testid={`retry-send-prepared-btn-${invite.assignedRole}`}
                            disabled={
                              dispatchingEmail === invite.email ||
                              !backendCaps.teamInviteFunctionReady
                            }
                            onClick={() => void handleDispatchPreparedInvite(invite)}
                            className="w-full text-left px-3.5 py-2 hover:bg-[#EEF4E8] text-[#3B5728] font-medium cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                          >
                            {dispatchingEmail === invite.email ? 'Sending...' : 'Send invitation now'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setInspectRoleId(invite.assignedRole);
                            setOpenMenuId(null);
                          }}
                          className="w-full text-left px-3.5 py-2 hover:bg-[#FAF9F5] text-[#2D3025] cursor-pointer"
                        >
                          View permissions
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPendingInvites((prev) =>
                              prev.filter((p) => p.email.toLowerCase() !== invite.email.toLowerCase())
                            );
                            setOpenMenuId(null);
                          }}
                          className="w-full text-left px-3.5 py-2 hover:bg-[#FBECEC] text-[#800020] font-medium cursor-pointer"
                        >
                          Remove prepared
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* FRANCHISE COUNTRY AUTHORITY (Governance 1.3 — Global Creator Only)    */}
      {/* ===================================================================== */}
      {!embeddedInWizard && isCreator && (
        <div
          data-testid="franchise-country-authority-section"
          className="bg-white border border-[#E4E0D6] rounded-2xl p-6 space-y-5 shadow-[0_2px_10px_rgba(45,48,37,0.04)]"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFECE3] pb-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#800020]">
                <ShieldCheck size={14} />
                Franchise Country Authority · Creator Only
              </span>
              <h3 className="font-serif text-xl font-bold text-[#2D3025] mt-1">
                Country Super Admin &amp; Publish Entitlement — {countryName} ({cc})
              </h3>
              <p className="text-xs text-[#55574B] mt-1 max-w-2xl">
                Appoint an active Country Super Admin with full operational, media approval (Principle 40), and ordinary team authority exclusively for {countryName}. Initial country activation remains strictly Global Creator only.
              </p>
            </div>
            {isTestCountry && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF6EC] text-[#7A510E] text-xs font-semibold">
                <Lock size={13} />
                Permanent Test Country · Publishing Locked
              </span>
            )}
          </div>

          {csaFeedback && (
            <div
              className={`rounded-xl px-4 py-3 text-xs font-medium flex items-start gap-2 ${
                csaFeedback.type === 'success'
                  ? 'bg-[#EEF4E8] text-[#3B5728] border border-[#C9DBBA]'
                  : 'bg-[#FBECEC] text-[#800020] border border-[#EBCBCB]'
              }`}
            >
              {csaFeedback.type === 'success' ? (
                <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
              ) : (
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
              )}
              <span>{csaFeedback.text}</span>
            </div>
          )}

          {/* Country-level LIVE franchise publish entitlement toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#FAF9F5] border border-[#E4E0D6] p-4">
            <div>
              <p className="text-sm font-semibold text-[#2D3025]">
                Allow LIVE direct franchise publishing for {countryName}
              </p>
              <p className="text-xs text-[#55574B] mt-0.5">
                {isTestCountry
                  ? 'Permanently disabled for internal test countries (such as ZZ).'
                  : 'Required together with individual Country Super Admin publish permission for post-activation LIVE updates and rollbacks.'}
              </p>
            </div>
            <button
              type="button"
              data-testid="toggle-franchise-publish-entitlement-btn"
              disabled={entitlementBusy || isTestCountry}
              onClick={() => void handleToggleFranchisePublishEntitlement(!franchisePublishFlag)}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0 ${
                franchisePublishFlag
                  ? 'bg-[#EEF4E8] border-[#B6CFA2] text-[#2D451F]'
                  : 'bg-white border-[#D7D3C7] text-[#2D3025] hover:border-[#800020]'
              }`}
            >
              {entitlementBusy
                ? 'Updating...'
                : franchisePublishFlag
                  ? 'Enabled (Click to Disable)'
                  : 'Disabled (Click to Enable)'}
            </button>
          </div>

          {/* Appoint / Update Country Super Admin form */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-5 space-y-1">
              <label className="block text-xs font-semibold text-[#2D3025]">
                Verified account email
              </label>
              <input
                type="email"
                data-testid="csa-email-input"
                value={csaEmailInput}
                onChange={(e) => setCsaEmailInput(e.target.value)}
                placeholder="country.lead@example.com"
                className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F5] border border-[#D7D3C7] text-sm text-[#2D3025] outline-none focus:border-[#800020]"
              />
            </div>
            <div className="md:col-span-4 space-y-1">
              <label className="block text-xs font-semibold text-[#2D3025]">
                Governance note (optional)
              </label>
              <input
                type="text"
                value={csaNotesInput}
                onChange={(e) => setCsaNotesInput(e.target.value)}
                placeholder={`Appointed ${cc} franchise lead`}
                className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F5] border border-[#D7D3C7] text-sm text-[#2D3025] outline-none focus:border-[#800020]"
              />
            </div>
            <div className="md:col-span-3 flex items-center gap-2">
              <button
                type="button"
                data-testid="appoint-csa-btn"
                disabled={csaBusy || !csaEmailInput.trim()}
                onClick={() =>
                  void handleSetCountrySuperAdmin(csaEmailInput, true, csaCanPublishInput)
                }
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-white text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {csaBusy ? 'Saving...' : 'Appoint / Update'}
              </button>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#2D3025] cursor-pointer">
            <input
              type="checkbox"
              data-testid="csa-can-publish-checkbox"
              checked={isTestCountry ? false : csaCanPublishInput}
              disabled={isTestCountry || csaBusy}
              onChange={(e) => setCsaCanPublishInput(e.target.checked)}
              className="accent-[#800020] w-4 h-4"
            />
            <span>
              Grant LIVE publish &amp; rollback entitlement to this Country Super Admin (takes effect only after Creator activates {countryName} and enables country franchise publishing)
            </span>
          </label>
        </div>
      )}

      {/* ===================================================================== */}
      {/* CREATOR CONTINUITY & DESIGNATED SUCCESSOR (Proposed Principle 42)     */}
      {/* Integrated inside existing Studio Team & Access — no new dashboard.   */}
      {/* ===================================================================== */}
      {!embeddedInWizard && (isCreator || isSuperAdmin || isDesignatedSuccessor) && (
        <div
          data-testid="creator-continuity-section"
          className="bg-white border border-[#E4E0D6] rounded-2xl p-6 space-y-5 shadow-[0_2px_10px_rgba(45,48,37,0.04)]"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFECE3] pb-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#800020]">
                <ShieldCheck size={14} />
                Creator Authority &amp; Continuity
              </span>
              <h3 className="font-serif text-xl font-bold text-[#2D3025] mt-1">
                {continuity?.mutual_backup_mode
                  ? 'Global Creator Mutual Backup & Designated Successor'
                  : 'Exclusive Creator Identity & Designated Successor'}
              </h3>
              <p className="text-xs text-[#55574B] mt-1 max-w-2xl">
                {continuity?.mutual_backup_mode
                  ? 'IDEMO supports up to 2 active Global Creator accounts as equal mutual backups (MFA required), plus 1 optional dormant Designated Successor. Neither Global Creator can remove or demote the other from the UI.'
                  : 'IDEMO maintains exactly one explicit active Creator and at most one optional dormant Designated Successor. Super Admin operational access never confers Creator authority, and successor nomination grants zero operational privileges.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {continuity?.is_creator ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EEF4E8] text-[#3B5728] text-xs font-semibold">
                  <ShieldCheck size={13} />
                  {continuity.mutual_backup_mode ? 'Active Global Creator' : 'Active Creator'}
                </span>
              ) : continuity?.is_designated_successor ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F5EFE0] text-[#6B5421] text-xs font-semibold">
                  <Lock size={13} />
                  Dormant Designated Successor (Zero Access)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EFECE3] text-[#4A4C40] text-xs font-semibold">
                  <Lock size={13} />
                  Read-Only (Creator Authority Required)
                </span>
              )}
            </div>
          </div>

          {continuityLoading && !continuity && (
            <p className="text-sm text-[#55574B]">Loading authoritative Creator continuity status...</p>
          )}

          {continuity?.migrationPending && (
            <div className="rounded-xl bg-[#FAF6EC] border border-[#E6D9B8] p-4 text-xs text-[#5C4A1E] flex items-start gap-2.5">
              <Info size={16} className="shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Creator Continuity schema not yet deployed</p>
                <p className="mt-0.5">
                  Deploy consolidated migration <code className="font-mono">20261226070000</code> and bind the explicit initial Creator account to enable server-enforced continuity controls.
                </p>
              </div>
            </div>
          )}

          {continuity && continuity.success && !continuity.creator_initialized && (
            <div className="rounded-xl bg-[#FDF4F4] border border-[#EBCBCB] p-4 text-xs text-[#6B1D27] flex items-start gap-2.5">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Explicit Creator Identity Selection Required</p>
                <p className="mt-0.5">
                  No account has been explicitly bound as the active Creator yet. Existing Super Admin operational permissions remain active, while Creator-only publishing, media approval, and succession controls stay fail-closed until the Creator completes the one-time explicit identity selection in the deployment runbook.
                </p>
              </div>
            </div>
          )}

          {continuityFeedback && (
            <div
              className={`rounded-xl px-4 py-3 text-xs font-medium flex items-start gap-2 ${
                continuityFeedback.type === 'success'
                  ? 'bg-[#EEF4E8] text-[#3B5728] border border-[#C9DBBA]'
                  : continuityFeedback.type === 'warning'
                    ? 'bg-[#FAF6EC] text-[#5C4A1E] border border-[#E6D9B8]'
                    : 'bg-[#FBECEC] text-[#800020] border border-[#EBCBCB]'
              }`}
            >
              {continuityFeedback.type === 'success' ? (
                <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
              ) : (
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
              )}
              <span>{continuityFeedback.text}</span>
            </div>
          )}

          {continuity && continuity.success && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Active Global Creators Card (1/2 or 2/2 Mutual Backup) */}
              <div className="rounded-xl border border-[#E4E0D6] bg-[#FAF9F5] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#55574B]">
                    {continuity.mutual_backup_mode
                      ? 'Active Global Creators (Hard Cap 2)'
                      : 'Active Creator (Unique Server-Enforced)'}
                  </p>
                  {continuity.mutual_backup_mode && (
                    <span className="px-2 py-0.5 rounded-full bg-white border border-[#DFDBD0] text-[10px] font-bold text-[#2D3025]">
                      {continuity.active_creator_count ?? (continuity.active_creators?.length || 0)} / {continuity.max_active_creators ?? 2}
                    </span>
                  )}
                </div>
                {(() => {
                  const seats =
                    continuity.active_creators && continuity.active_creators.length > 0
                      ? continuity.active_creators
                      : continuity.active_creator
                        ? [continuity.active_creator]
                        : [];
                  if (seats.length === 0) {
                    if (continuity.is_designated_successor && (continuity.active_creator_count || 0) > 0) {
                      return (
                        <p className="text-xs text-[#4A4C40]">
                          {continuity.active_creator_count} active Global Creator account(s) assigned (details private).
                        </p>
                      );
                    }
                    return (
                      <p className="text-xs text-[#6B6D61]">Unassigned — awaiting explicit Creator selection.</p>
                    );
                  }
                  return (
                    <div className="space-y-2.5">
                      {seats.map((seat, idx) => (
                        <div
                          key={seat.user_id || seat.email || `creator-seat-${idx}`}
                          className="rounded-lg bg-white border border-[#E4E0D6] p-3 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-semibold text-[#1F2119] break-all">
                              {seat.email || 'Assigned (Private)'}
                            </p>
                            {seat.is_caller && (
                              <span className="shrink-0 px-2 py-0.5 rounded bg-[#EEF4E8] text-[#3B5728] text-[10px] font-bold uppercase tracking-wider">
                                You
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#4A4C40]">
                            {seat.authority_source && (
                              <span className="px-2 py-0.5 rounded bg-[#FAF9F5] border border-[#DFDBD0] font-medium">
                                {seat.authority_source.replace(/_/g, ' ')}
                              </span>
                            )}
                            {typeof seat.mfa_verified === 'boolean' && (
                              <span
                                className={`px-2 py-0.5 rounded font-medium ${
                                  seat.mfa_verified
                                    ? 'bg-[#EEF4E8] text-[#3B5728]'
                                    : 'bg-[#FAF6EC] text-[#7A5915]'
                                }`}
                              >
                                {seat.mfa_verified ? 'MFA Verified' : 'MFA Required'}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                      {continuity.mutual_backup_mode && (continuity.active_creator_count ?? seats.length) < (continuity.max_active_creators ?? 2) && (
                        <p className="text-[11px] text-[#55574B] pt-0.5">
                          Slot 2 of 2 is open. To add your backup Global Creator (verified email + MFA required), execute{' '}
                          <code className="font-mono">idemo_internal.grant_backup_global_creator()</code> via Supabase SQL Editor.
                        </p>
                      )}
                      {continuity.mutual_backup_mode && (
                        <p className="text-[11px] text-[#55574B]">
                          Mutual protection active: neither Global Creator can remove or demote the other from the UI.
                        </p>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Dormant Designated Successor Card */}
              <div className="rounded-xl border border-[#E4E0D6] bg-[#FAF9F5] p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#55574B]">
                    Designated Successor (Optional · Max 1)
                  </p>
                  {continuity.designated_successor && (
                    <span className="px-2 py-0.5 rounded-full bg-[#EFECE3] text-[#4A4C40] text-[10px] font-bold uppercase tracking-wider">
                      DORMANT · ZERO ACCESS
                    </span>
                  )}
                </div>
                {continuity.designated_successor ? (
                  <>
                    <p className="text-sm font-semibold text-[#1F2119] break-all">
                      {continuity.designated_successor.email}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span
                        className={`px-2 py-0.5 rounded font-medium ${
                          continuity.designated_successor.account_verified
                            ? 'bg-[#EEF4E8] text-[#3B5728]'
                            : 'bg-[#FBECEC] text-[#800020]'
                        }`}
                      >
                        {continuity.designated_successor.account_verified ? 'Verified Account' : 'Unverified'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded font-medium ${
                          continuity.designated_successor.mfa_verified
                            ? 'bg-[#EEF4E8] text-[#3B5728]'
                            : 'bg-[#FBECEC] text-[#800020]'
                        }`}
                      >
                        {continuity.designated_successor.mfa_verified ? 'MFA Verified' : 'MFA Missing'}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white border border-[#DFDBD0] text-[#4A4C40]">
                        Cannot self-activate
                      </span>
                    </div>
                    {continuity.designated_successor.nomination_note && (
                      <p className="text-xs text-[#55574B] pt-1">
                        Note: {continuity.designated_successor.nomination_note}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-[#6B6D61]">
                    No Designated Successor nominated. Only the active Creator may nominate an independent verified account with MFA enrolled.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Self-Service Authenticator (TOTP MFA) Enrollment & Status */}
          <StudioMfaSetupCard
            compact
            onVerified={() => {
              void refreshCreatorContinuity();
            }}
          />

          {/* Creator-Only Management Controls (Hidden from Super Admins & Dormant Successor) */}
          {continuity?.success && continuity.can_manage_succession && (
            <div className="space-y-4 pt-2 border-t border-[#EFECE3]">
              <form onSubmit={handleNominateSuccessor} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-5">
                  <label className="block text-xs font-semibold text-[#2D3025] mb-1">
                    {continuity.designated_successor ? 'Replace Designated Successor (Email)' : 'Nominate Designated Successor (Email)'}
                  </label>
                  <input
                    type="email"
                    required
                    value={successorEmailInput}
                    onChange={(e) => setSuccessorEmailInput(e.target.value)}
                    placeholder="successor@example.com"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DFDBD0] bg-[#FAF9F5] text-sm text-[#1F2119] focus:outline-none focus:border-[#5D6B3C]"
                  />
                </div>
                <div className="md:col-span-4">
                  <label className="block text-xs font-semibold text-[#2D3025] mb-1">
                    Continuity Note (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={240}
                    value={successorNoteInput}
                    onChange={(e) => setSuccessorNoteInput(e.target.value)}
                    placeholder="e.g. Family / Legal custodian continuity"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DFDBD0] bg-[#FAF9F5] text-sm text-[#1F2119] focus:outline-none focus:border-[#5D6B3C]"
                  />
                </div>
                <div className="md:col-span-3">
                  <button
                    type="submit"
                    disabled={continuityBusy}
                    className="w-full min-h-[44px] px-4 rounded-xl bg-[#2D3025] hover:bg-[#1F2119] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {continuityBusy
                      ? 'Saving...'
                      : continuity.designated_successor
                        ? 'Replace Successor'
                        : 'Nominate Successor'}
                  </button>
                </div>
              </form>

              {continuity.designated_successor && (
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowRevokeConfirm((prev) => !prev);
                      setShowTransferPanel(false);
                    }}
                    className="min-h-[44px] px-4 rounded-xl border border-[#EBCBCB] bg-[#FDF4F4] hover:bg-[#FBECEC] text-[#800020] text-xs font-semibold cursor-pointer"
                  >
                    Revoke Designated Successor
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowTransferPanel((prev) => !prev);
                      setShowRevokeConfirm(false);
                    }}
                    className="min-h-[44px] px-4 rounded-xl border border-[#2D3025] bg-white hover:bg-[#FAF9F5] text-[#2D3025] text-xs font-semibold cursor-pointer"
                  >
                    Voluntary Creator Transfer (Fresh MFA Required)
                  </button>
                </div>
              )}

              {/* Inline Revoke Confirmation */}
              {showRevokeConfirm && continuity.designated_successor && (
                <div className="rounded-xl border border-[#EBCBCB] bg-[#FDF4F4] p-4 space-y-3">
                  <p className="text-xs font-semibold text-[#800020]">
                    Revoke dormant nomination for {continuity.designated_successor.email}?
                  </p>
                  <input
                    type="text"
                    maxLength={240}
                    value={revokeReasonInput}
                    onChange={(e) => setRevokeReasonInput(e.target.value)}
                    placeholder="Reason for revocation (recorded in permanent audit log)"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#EBCBCB] bg-white text-xs text-[#1F2119]"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={continuityBusy}
                      onClick={() => void handleRevokeSuccessor()}
                      className="min-h-[44px] px-4 rounded-xl bg-[#800020] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {continuityBusy ? 'Revoking...' : 'Confirm Revocation'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowRevokeConfirm(false)}
                      className="min-h-[44px] px-4 rounded-xl border border-[#DFDBD0] bg-white text-xs font-medium text-[#2D3025] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Voluntary Transfer Panel (Fresh AAL2 MFA + Explicit Confirmation) */}
              {showTransferPanel && continuity.designated_successor && (
                <form
                  onSubmit={handleVoluntaryTransfer}
                  className="rounded-xl border border-[#800020]/35 bg-[#FAF9F5] p-5 space-y-4"
                >
                  <div>
                    <h4 className="font-serif text-base font-bold text-[#800020]">
                      Voluntary Atomic Transfer of Creator Authority
                    </h4>
                    <p className="text-xs text-[#4A4C40] mt-1">
                      {continuity.mutual_backup_mode && (continuity.active_creator_count ?? 1) > 1
                        ? (
                          <>
                            This immediately transfers <strong>your</strong> Global Creator seat to <strong>{continuity.designated_successor.email}</strong>, removes your own Creator authority atomically, leaves the other active Global Creator completely untouched, and records an immutable audit entry.
                          </>
                        )
                        : (
                          <>
                            This immediately transfers sole Creator authority to <strong>{continuity.designated_successor.email}</strong>, removes your Creator authority atomically, preserves your existing operational permissions unless separately changed, and records an immutable audit entry.
                          </>
                        )}
                    </p>
                  </div>

                  {/* Step 1: Fresh MFA (AAL2) Gate */}
                  <div className="rounded-xl border border-[#DFDBD0] bg-white p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#2D3025]">
                        Step 1 — Fresh MFA Verification (AAL2 within 10 minutes)
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          continuity.caller_fresh_mfa_ready
                            ? 'bg-[#EEF4E8] text-[#3B5728]'
                            : 'bg-[#FAF6EC] text-[#7A5915]'
                        }`}
                      >
                        {continuity.caller_fresh_mfa_ready ? 'Fresh MFA Verified' : 'Verification Required'}
                      </span>
                    </div>
                    {!continuity.caller_fresh_mfa_ready && (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={mfaCodeInput}
                          onChange={(e) => setMfaCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="6-digit authenticator code"
                          className="w-48 min-h-[44px] px-3 rounded-xl border border-[#DFDBD0] bg-[#FAF9F5] text-sm font-mono tracking-widest text-[#1F2119]"
                        />
                        <button
                          type="button"
                          disabled={mfaVerifying || mfaCodeInput.length !== 6}
                          onClick={() => void handleVerifyFreshMfa()}
                          className="min-h-[44px] px-4 rounded-xl bg-[#2D3025] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {mfaVerifying ? 'Verifying...' : 'Verify Fresh MFA'}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Step 2: Explicit Confirmation */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#2D3025] mb-1">
                        Confirm Successor Email
                      </label>
                      <input
                        type="email"
                        required
                        value={transferEmailConfirm}
                        onChange={(e) => setTransferEmailConfirm(e.target.value)}
                        placeholder={continuity.designated_successor.email}
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DFDBD0] bg-white text-sm text-[#1F2119]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#2D3025] mb-1">
                        Type Exact Phrase: <code className="font-mono text-[#800020]">TRANSFER CREATOR AUTHORITY</code>
                      </label>
                      <input
                        type="text"
                        required
                        value={transferPhraseInput}
                        onChange={(e) => setTransferPhraseInput(e.target.value)}
                        placeholder="TRANSFER CREATOR AUTHORITY"
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DFDBD0] bg-white text-sm font-mono text-[#1F2119]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2D3025] mb-1">
                      Transfer Reason (Recorded Permanently)
                    </label>
                    <input
                      type="text"
                      maxLength={240}
                      value={transferReasonInput}
                      onChange={(e) => setTransferReasonInput(e.target.value)}
                      placeholder="e.g. Planned leadership transition"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DFDBD0] bg-white text-sm text-[#1F2119]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={
                        continuityBusy ||
                        !continuity.caller_fresh_mfa_ready ||
                        transferPhraseInput.trim().toUpperCase() !== 'TRANSFER CREATOR AUTHORITY'
                      }
                      className="min-h-[44px] px-5 rounded-xl bg-[#800020] hover:bg-[#66001A] text-white text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      {continuityBusy ? 'Transferring...' : 'Confirm Atomic Creator Transfer'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowTransferPanel(false)}
                      className="min-h-[44px] px-4 rounded-xl border border-[#DFDBD0] bg-white text-xs font-medium text-[#2D3025] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Documented Emergency Recovery Boundary Notice */}
          <div className="rounded-xl bg-[#FAF9F5] border border-[#EFECE3] p-3.5 text-xs text-[#4A4C40] flex items-start gap-2.5">
            <Lock size={15} className="text-[#800020] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#2D3025]">Emergency Succession Safeguard</p>
              <p className="mt-0.5">
                Neither a Designated Successor nor any Super Admin can self-activate Creator authority, and inactivity alone never triggers transfer. Emergency succession requires documented verification by two independent custodians executed through the controlled database recovery runbook.
              </p>
            </div>
          </div>

          {/* Permanent Continuity Audit History (Read-Only) */}
          {continuity?.history && continuity.history.length > 0 && (
            <div className="pt-2 border-t border-[#EFECE3] space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#55574B]">
                Permanent Continuity Audit History
              </p>
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {continuity.history.map((entry, idx) => (
                  <div
                    key={`${entry.created_at}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 text-xs px-3 py-2 rounded-lg bg-[#FAF9F5] border border-[#EFECE3]"
                  >
                    <span className="font-medium text-[#2D3025]">
                      {entry.action.replace(/^CREATOR_/, '').replace(/_/g, ' ')}
                    </span>
                    <span className="text-[#55574B] font-mono text-[11px]">
                      {new Date(entry.created_at).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Plain-English Role Permission Modal */}
      {inspectRoleId && (() => {
        const def = getStudioRolePlainDefinition(inspectRoleId);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2D3025]/45">
            <div className="bg-white border border-[#E4E0D6] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-[#5D6B3C] uppercase tracking-wider">
                    {countryName} · Country Role
                  </span>
                  <h3 className="font-serif text-2xl font-bold text-[#2D3025] mt-0.5">
                    {def.label}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectRoleId(null)}
                  className="p-1.5 rounded-lg hover:bg-[#FAF9F5] cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
              <p className="text-sm text-[#4A4C40]">{def.shortSummary}</p>
              <div className="space-y-2.5 text-sm">
                <div>
                  <p className="font-semibold text-[#3B5728] text-xs uppercase tracking-wider mb-1">
                    Allowed in {countryName}
                  </p>
                  <ul className="space-y-1 text-[#2D3025]">
                    {def.canDo.map((line, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 size={14} className="text-[#5D6B3C] shrink-0 mt-1" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-semibold text-[#800020] text-xs uppercase tracking-wider mb-1">
                    Protected boundaries
                  </p>
                  <ul className="space-y-1 text-[#4A4C40]">
                    {def.cannotDo.map((line, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Lock size={14} className="text-[#800020] shrink-0 mt-1" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectRoleId(null)}
                className="w-full min-h-[42px] rounded-xl bg-[#2D3025] text-white text-sm font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
