/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Stage 1 — Authoritative Studio Capability Governance Service
 * Invokes country-scoped, role-checked PostgreSQL SECURITY DEFINER RPCs.
 * Never bypasses backend RBAC or automatically assigns specialist status.
 */

import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';

export interface StudioCapabilityDefinition {
  id: string;
  code: string;
  label_en: string;
  label_sr: string;
}

export type RecommendationCapabilityLevel = 'required' | 'preferred' | 'remove';

export interface RecommendationCapabilityAssignment {
  capability_id: string;
  code: string;
  label_en: string;
  label_sr: string;
  requirement_level: 'required' | 'preferred' | 'informational';
}

export type PartnerCapabilityModerationAction = 'approved' | 'suspended' | 'rejected' | 'remove';

export interface PartnerCapabilityAssignment {
  capability_id: string;
  code: string;
  label_en: string;
  label_sr: string;
  status: 'proposed' | 'approved' | 'rejected' | 'suspended';
  reviewed_at?: string | null;
}

export interface StudioCapabilityActionResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value?: string | null): boolean {
  return Boolean(value && UUID_RE.test(value.trim()));
}

export async function listStudioCapabilities(): Promise<StudioCapabilityActionResult<StudioCapabilityDefinition[]>> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase is not configured.' };
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { success: false, error: 'Supabase client unavailable.' };
  }
  const { data, error } = await supabase.rpc('studio_list_capabilities');
  if (error) {
    return { success: false, error: error.message };
  }
  return {
    success: true,
    data: Array.isArray(data) ? (data as StudioCapabilityDefinition[]) : [],
  };
}

export async function getRecommendationCapabilitiesStudio(
  recommendationId: string
): Promise<StudioCapabilityActionResult<RecommendationCapabilityAssignment[]>> {
  if (!isValidUuid(recommendationId)) {
    return { success: false, error: 'Canonical database UUID required for recommendation capabilities.' };
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { success: false, error: 'Supabase client unavailable.' };
  }
  const { data, error } = await supabase.rpc('studio_get_recommendation_capabilities', {
    p_recommendation_id: recommendationId,
  });
  if (error) {
    return { success: false, error: error.message };
  }
  return {
    success: true,
    data: Array.isArray(data) ? (data as RecommendationCapabilityAssignment[]) : [],
  };
}

export async function setRecommendationCapabilityStudio(
  recommendationId: string,
  capabilityId: string,
  requirementLevel: RecommendationCapabilityLevel
): Promise<StudioCapabilityActionResult> {
  if (!isValidUuid(recommendationId) || !isValidUuid(capabilityId)) {
    return { success: false, error: 'Valid recommendation and capability UUIDs are required.' };
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { success: false, error: 'Supabase client unavailable.' };
  }
  const { data, error } = await supabase.rpc('studio_set_recommendation_capability', {
    p_recommendation_id: recommendationId,
    p_capability_id: capabilityId,
    p_requirement_level: requirementLevel,
  });
  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true, data };
}

export async function getPartnerCapabilitiesStudio(
  partnerId: string
): Promise<StudioCapabilityActionResult<PartnerCapabilityAssignment[]>> {
  if (!isValidUuid(partnerId)) {
    return { success: false, error: 'Canonical database UUID required for partner capabilities.' };
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { success: false, error: 'Supabase client unavailable.' };
  }
  const { data, error } = await supabase.rpc('studio_get_partner_capabilities', {
    p_partner_id: partnerId,
  });
  if (error) {
    return { success: false, error: error.message };
  }
  return {
    success: true,
    data: Array.isArray(data) ? (data as PartnerCapabilityAssignment[]) : [],
  };
}

export async function setPartnerCapabilityStudio(
  partnerId: string,
  capabilityId: string,
  status: PartnerCapabilityModerationAction
): Promise<StudioCapabilityActionResult> {
  if (!isValidUuid(partnerId) || !isValidUuid(capabilityId)) {
    return { success: false, error: 'Valid partner and capability UUIDs are required.' };
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { success: false, error: 'Supabase client unavailable.' };
  }
  const { data, error } = await supabase.rpc('studio_set_partner_capability', {
    p_partner_id: partnerId,
    p_capability_id: capabilityId,
    p_status: status,
  });
  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true, data };
}
