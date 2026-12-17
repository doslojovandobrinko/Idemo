# IDEMO Serbia — Media Authority & Supabase Precedence Architecture Proposal
**Phase 1B — Section 10 Governance-Compliant Resolution Design**
*Status: Proposal & Architectural Demonstration ONLY (No Production Database or Runtime Precedence Modified Yet)*

---

## 1. Root Cause Identified in Phase 1A

Inspecting `src/lib/recommendationMediaService.ts` (`getApprovedPrimaryMedia`, lines 137–153) revealed an architectural friction between **Principle 36 (Supabase SSOT)** and **Principle 40 (Human-Only Media Change Authority)**:

```ts
// CURRENT PRODUCTION BEHAVIOR (src/lib/recommendationMediaService.ts:137-153)
export function getApprovedPrimaryMedia(recommendationId: string, defaultImage?: string): string {
  const approvalRecord = humanMediaApprovals.get(recommendationId);        // (1) In-memory Map ONLY (lost on reload!)
  if (approvalRecord) return approvalRecord.canonicalMediaRef || ...;
  if (defaultImage && defaultImage.startsWith('recommendation-media/')) {  // (2) Only private bucket prefix bypasses map
    return defaultImage;
  }
  const canonicalImg = CANONICAL_PRIMARY_MEDIA_MAP[recommendationId];      // (3) Static map silently overrides public Supabase URLs!
  if (canonicalImg && ...) return canonicalImg;
  if (defaultImage && ...) return defaultImage;                            // (4) Supabase URL only used if absent from static map
  return '';
}
```

### Operational Consequences
1. **Studio / Supabase Persistence Gap:** When the Creator or an authorized Admin approves and updates `recommendations.image_url` in Supabase to a new verified asset in `idemo-public-assets/` (or any non-`recommendation-media/` path), the static bundle map `CANONICAL_PRIMARY_MEDIA_MAP` silently overrides the live Supabase record after any page reload or across devices.
2. **Unsafe Naive Fix Warning:** Simply reversing precedence so `defaultImage` (raw Supabase `image_url`) always wins over `CANONICAL_PRIMARY_MEDIA_MAP` would **violate Principle 40**: any automated script, migration, sync job, or unapproved draft edit touching `recommendations.image_url` would silently publish unapproved imagery to visitors.

---

## 2. Proposed Controlled Precedence Chain (Reconciling Principle 36 & Principle 40)

To make **explicit human-approved media stored in Supabase** authoritative across reloads, devices, and caches **without** weakening Principle 40 safeguards:

| Priority | Source | Authority Condition | Governance Principle Satisfied |
| :--- | :--- | :--- | :--- |
| **1** | Session Human Approval (`humanMediaApprovals`) | Active Studio session record created via `approveMediaChangeSecure()` | Immediate Creator preview prior to reload |
| **2** | **Verified Persistent Supabase Media Approval** | Supabase row carries **either**:<br>a) Governed private storage ref `recommendation-media/...` (RPC-gated via `attach_recommendation_media`), **OR**<br>b) Explicit persisted approval metadata (`metadata.mediaApproval.status === 'approved'`, non-empty `approvingHuman`, valid ISO `approvalTimestamp`, and `approvedImageUrl === row.image_url`) | **Principle 36 (Supabase SSOT)** + **Principle 40 (Human-Only Approval)** across all reloads, devices & caches |
| **3** | Immutable Static Canonical Map (`CANONICAL_PRIMARY_MEDIA_MAP[recId]`) | Fallback safeguard when Supabase `image_url` is **missing, unapproved, or drifted** without matching human approval signature | **Principle 40 Safeguard** + Offline-First resilience; emits non-blocking `MediaIntegrityWarning` in Studio |
| **4** | Unapproved Supabase `image_url` | ONLY when `CANONICAL_PRIMARY_MEDIA_MAP[recId]` has no existing approved entry (newly created recommendations) | Allows new curated entries without blocking initial authoring |
| **5** | Static Recommendations Baseline (`src/data/recommendations.ts`) → Country Fallback | Degraded-network / cold-offline baseline only | Offline-First durability |

---

## 3. Verifiable Reference Implementation (For Phase 1C Approval)

```ts
export interface PersistedMediaApprovalMeta {
  status: 'approved' | 'rolled_back' | 'pending';
  approvedImageUrl: string;
  previousImageUrl?: string;
  approvingHuman: string;
  approvalTimestamp: string;
  reasonForChange?: string;
  licenseType?: string;
  attributionText?: string;
}

export interface ControlledMediaResolutionResult {
  resolvedUrl: string;
  authoritySource:
    | 'session_human_approval'
    | 'supabase_governed_storage'
    | 'supabase_human_approved_ssot'
    | 'canonical_static_safeguard'
    | 'supabase_new_record'
    | 'empty';
  driftWarning?: {
    code: 'UNAPPROVED_SUPABASE_DRIFT_BLOCKED';
    recommendationId: string;
    blockedSupabaseUrl: string;
    preservedCanonicalUrl: string;
  };
}

export function resolveControlledPrimaryMedia(params: {
  recommendationId: string;
  supabaseImageUrl?: string | null;
  supabaseApproval?: PersistedMediaApprovalMeta | null;
  sessionApproval?: HumanMediaApprovalRecord | null;
  canonicalStaticMap: Record<string, string>;
}): ControlledMediaResolutionResult {
  const { recommendationId, supabaseImageUrl, supabaseApproval, sessionApproval, canonicalStaticMap } = params;
  const cleanDbUrl = (supabaseImageUrl || '').trim();
  const cleanCanonical = (canonicalStaticMap[recommendationId] || '').trim();

  // 1. Active session explicit human approval (IDEMO Studio live preview)
  if (sessionApproval?.approvingHuman && sessionApproval?.approvalTimestamp) {
    const ref = sessionApproval.canonicalMediaRef || sessionApproval.proposedImage || '';
    if (ref) return { resolvedUrl: ref, authoritySource: 'session_human_approval' };
  }

  // 2a. RPC-governed Supabase private media storage path
  if (cleanDbUrl && (cleanDbUrl.startsWith('recommendation-media/') || cleanDbUrl.startsWith('/recommendation-media/'))) {
    return { resolvedUrl: cleanDbUrl, authoritySource: 'supabase_governed_storage' };
  }

  // 2b. Explicitly human-approved persistent Supabase record (SSOT)
  const hasValidPersistedApproval = Boolean(
    cleanDbUrl &&
    supabaseApproval &&
    supabaseApproval.status === 'approved' &&
    supabaseApproval.approvingHuman.trim().length > 0 &&
    !Number.isNaN(Date.parse(supabaseApproval.approvalTimestamp)) &&
    supabaseApproval.approvedImageUrl.trim() === cleanDbUrl
  );
  if (hasValidPersistedApproval) {
    return { resolvedUrl: cleanDbUrl, authoritySource: 'supabase_human_approved_ssot' };
  }

  // 3. Static canonical safeguard blocks unapproved Supabase drift
  if (cleanCanonical) {
    const hasDrift = Boolean(cleanDbUrl && cleanDbUrl !== cleanCanonical);
    return {
      resolvedUrl: cleanCanonical,
      authoritySource: 'canonical_static_safeguard',
      ...(hasDrift
        ? {
            driftWarning: {
              code: 'UNAPPROVED_SUPABASE_DRIFT_BLOCKED',
              recommendationId,
              blockedSupabaseUrl: cleanDbUrl,
              preservedCanonicalUrl: cleanCanonical,
            },
          }
        : {}),
    };
  }

  // 4. New recommendation without prior canonical entry
  if (cleanDbUrl) {
    return { resolvedUrl: cleanDbUrl, authoritySource: 'supabase_new_record' };
  }

  return { resolvedUrl: '', authoritySource: 'empty' };
}
```

---

## 4. Rollback & Audit Trail Guarantee

1. **Zero Destructive Overwrites:** Every approved media replacement persists `{ previousImageUrl, approvedImageUrl, approvingHuman, approvalTimestamp, reasonForChange, licenseType, attributionText }` inside Supabase `recommendations.metadata.mediaApproval` (and an append-only history array `mediaApprovalHistory[]` or `recommendation_media_approvals` audit table).
2. **Instant Rollback:** Rolling back sets `image_url = previousImageUrl` and writes a new human-signed approval record (`reasonForChange: 'Rollback to previous approved media'`), propagating immediately to all clients on next sync without requiring an app-store release.
3. **Zero Migration Risk:** Uses the existing JSONB `metadata` column (or optional dedicated audit table in Phase 1C) with 100% backward compatibility—existing rows without `metadata.mediaApproval` seamlessly stay protected by Priority 3 (`CANONICAL_PRIMARY_MEDIA_MAP`).
4. **Activation Gate:** Will ONLY be wired into `src/lib/recommendationMediaService.ts` and `src/App.tsx` after explicit Creator approval in Phase 1C.
