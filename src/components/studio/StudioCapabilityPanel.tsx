/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Minimal inline Studio capability controls embedded in existing Recommendation
 * and Partner editor modals (Stage 1). Enforces backend country & role RBAC via
 * authoritative PostgreSQL RPCs with zero automatic specialist assignment.
 */

import React, { useEffect, useState, useCallback } from 'react';
import { ShieldCheck, RefreshCw, AlertTriangle } from 'lucide-react';
import {
  isValidUuid,
  listStudioCapabilities,
  getRecommendationCapabilitiesStudio,
  setRecommendationCapabilityStudio,
  getPartnerCapabilitiesStudio,
  setPartnerCapabilityStudio,
  StudioCapabilityDefinition,
  RecommendationCapabilityLevel,
  PartnerCapabilityModerationAction,
} from '../../lib/studioCapabilityService';

interface StudioCapabilityPanelProps {
  mode: 'recommendation' | 'partner';
  entityId?: string | null;
}

export const StudioCapabilityPanel: React.FC<StudioCapabilityPanelProps> = ({
  mode,
  entityId,
}) => {
  const canonicalId = entityId && isValidUuid(entityId) ? entityId.trim() : null;
  const [definitions, setDefinitions] = useState<StudioCapabilityDefinition[]>([]);
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [savingCapId, setSavingCapId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!canonicalId) return;
    setLoading(true);
    setError(null);
    setNotice(null);

    const defsRes = await listStudioCapabilities();
    if (!defsRes.success) {
      setError(defsRes.error || 'Failed to load specialist capabilities.');
      setLoading(false);
      return;
    }
    setDefinitions(defsRes.data || []);

    if (mode === 'recommendation') {
      const assignedRes = await getRecommendationCapabilitiesStudio(canonicalId);
      if (!assignedRes.success) {
        setError(assignedRes.error || 'Failed to load recommendation capabilities.');
        setLoading(false);
        return;
      }
      const next: Record<string, string> = {};
      for (const item of assignedRes.data || []) {
        next[item.capability_id] = item.requirement_level;
      }
      setAssignments(next);
    } else {
      const assignedRes = await getPartnerCapabilitiesStudio(canonicalId);
      if (!assignedRes.success) {
        setError(assignedRes.error || 'Failed to load partner capabilities.');
        setLoading(false);
        return;
      }
      const next: Record<string, string> = {};
      for (const item of assignedRes.data || []) {
        next[item.capability_id] = item.status;
      }
      setAssignments(next);
    }
    setLoading(false);
  }, [canonicalId, mode]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRecommendationChange = async (
    capId: string,
    nextLevel: RecommendationCapabilityLevel
  ) => {
    if (!canonicalId) return;
    setSavingCapId(capId);
    setError(null);
    setNotice(null);
    const res = await setRecommendationCapabilityStudio(canonicalId, capId, nextLevel);
    if (!res.success) {
      setError(res.error || 'Unable to update recommendation capability.');
    } else {
      setAssignments((prev) => {
        const copy = { ...prev };
        if (nextLevel === 'remove') delete copy[capId];
        else copy[capId] = nextLevel;
        return copy;
      });
      setNotice('Saved to Supabase.');
    }
    setSavingCapId(null);
  };

  const handlePartnerChange = async (
    capId: string,
    nextStatus: PartnerCapabilityModerationAction
  ) => {
    if (!canonicalId) return;
    setSavingCapId(capId);
    setError(null);
    setNotice(null);
    const res = await setPartnerCapabilityStudio(canonicalId, capId, nextStatus);
    if (!res.success) {
      setError(res.error || 'Unable to update partner capability.');
    } else {
      setAssignments((prev) => {
        const copy = { ...prev };
        if (nextStatus === 'remove') delete copy[capId];
        else copy[capId] = nextStatus;
        return copy;
      });
      setNotice('Saved to Supabase.');
    }
    setSavingCapId(null);
  };

  return (
    <div className="p-4 bg-[#FAF9F5] border border-[#E5E3DB] rounded-2xl space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck size={15} className="text-[#800020] shrink-0" />
          <span className="font-mono text-[11px] uppercase font-bold tracking-wider text-[#1E2E20]">
            {mode === 'recommendation'
              ? 'Specialist Capability Requirements (Authoritative Routing)'
              : 'Verified Specialist Capabilities (Partner Qualification)'}
          </span>
        </div>
        {canonicalId && (
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-[#E5E3DB] text-[10px] font-mono text-[#57534E] hover:text-[#1E2E20] disabled:opacity-50"
          >
            <RefreshCw size={11} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        )}
      </div>

      <p className="text-[11px] font-mono text-[#6B695F] leading-relaxed">
        {mode === 'recommendation'
          ? 'Required capabilities are enforced strictly by PostgreSQL (zero fallback to unqualified general partners). Preferred capabilities improve ranking without excluding eligible partners.'
          : 'Approve, suspend, or revoke specialist capabilities for this verified partner. Enforced by country-scoped Studio RBAC and logged in audit_logs.'}
      </p>

      {!canonicalId ? (
        <div className="p-3 bg-white border border-[#E5E3DB] rounded-xl text-[11px] font-mono text-[#8C8A7D]">
          Save this {mode} to Supabase first to manage authoritative specialist capability bindings.
        </div>
      ) : error ? (
        <div className="p-3 bg-[#FFF5F5] border border-[#FECACA] rounded-xl flex items-start gap-2 text-[11px] font-mono text-[#991B1B]">
          <AlertTriangle size={14} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      ) : loading ? (
        <div className="p-3 bg-white border border-[#E5E3DB] rounded-xl text-[11px] font-mono text-[#8C8A7D]">
          Loading authoritative capabilities…
        </div>
      ) : definitions.length === 0 ? (
        <div className="p-3 bg-white border border-[#E5E3DB] rounded-xl text-[11px] font-mono text-[#8C8A7D]">
          No capability definitions are currently seeded in public.capabilities.
        </div>
      ) : (
        <div className="space-y-2">
          {definitions.map((cap) => {
            const currentVal = assignments[cap.id] || 'remove';
            const isSaving = savingCapId === cap.id;
            return (
              <div
                key={cap.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 bg-white border border-[#E5E3DB] rounded-xl"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#1E2E20] truncate">
                    {cap.label_en}
                  </div>
                  <div className="text-[10px] font-mono text-[#8C8A7D] truncate">
                    {cap.code}
                  </div>
                </div>
                {mode === 'recommendation' ? (
                  <select
                    aria-label={`Capability requirement for ${cap.label_en}`}
                    value={currentVal}
                    disabled={isSaving}
                    onChange={(e) =>
                      handleRecommendationChange(
                        cap.id,
                        e.target.value as RecommendationCapabilityLevel
                      )
                    }
                    className="h-9 px-2.5 bg-[#FAF9F5] border border-[#E5E3DB] rounded-lg text-[11px] font-mono font-bold text-[#1E2E20] disabled:opacity-50"
                  >
                    <option value="remove">Not Required</option>
                    <option value="preferred">Preferred (Optional)</option>
                    <option value="required">Required (Specialist Lock)</option>
                  </select>
                ) : (
                  <select
                    aria-label={`Partner capability status for ${cap.label_en}`}
                    value={currentVal}
                    disabled={isSaving}
                    onChange={(e) =>
                      handlePartnerChange(
                        cap.id,
                        e.target.value as PartnerCapabilityModerationAction
                      )
                    }
                    className="h-9 px-2.5 bg-[#FAF9F5] border border-[#E5E3DB] rounded-lg text-[11px] font-mono font-bold text-[#1E2E20] disabled:opacity-50"
                  >
                    <option value="remove">Not Assigned</option>
                    <option value="approved">Approved</option>
                    <option value="suspended">Suspended (Revoked)</option>
                    <option value="rejected">Rejected</option>
                  </select>
                )}
              </div>
            );
          })}
          {notice && (
            <div className="text-[10.5px] font-mono text-[#2E7D32] font-bold">
              ✓ {notice}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
