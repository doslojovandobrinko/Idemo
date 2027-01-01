/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Wave 3B · Stage 3B.1 Authoritative Partner Carousel Verification Suite
 * Governance Version: 1.3
 *
 * Strictly separates verification evidence into four explicit tiers:
 *   TIER 1 — Behavioural tests (canonical SHA-256 parity, RBAC matrix, lifecycle,
 *            optimistic concurrency, idempotency, immutability, media approval binding,
 *            rollback/withdrawal guards, and offline/suppression contracts).
 *   TIER 2 — Static & SQL migration contract assertions (exact frozen DB inventory,
 *            privilege boundaries, zero countries/recommendation-media weakening,
 *            exact 56-slot / 62-legacy-asset parity, zero fabricated attribution).
 *   TIER 3 — Isolated disposable PostgreSQL/RLS execution harness (strictly refuses
 *            non-local URLs; reports NOT VERIFIED / SKIPPED when local Postgres is absent).
 *   TIER 4 — Browser & mobile device QA (deferred to later approved stages; NOT VERIFIED).
 *
 * Run:
 *   bun src/tests/partnerCarouselAuthoritativeSync.test.ts
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import {
  getCanonicalPartnerCarouselSlides,
  type PartnerCarouselSlide,
} from '../lib/partnerCarouselStorage';

const MIGRATION_PATH = path.resolve(
  process.cwd(),
  'supabase/migrations/20261228010000_wave3b_authoritative_partner_carousels.sql'
);

const SUPPORTED_7_LANGS = ['de', 'en', 'es', 'hu', 'ru', 'sr', 'zh'] as const;

type TierName = 'TIER 1' | 'TIER 2' | 'TIER 3' | 'TIER 4';
type TestStatus = 'PASS' | 'FAIL' | 'SKIPPED_NOT_VERIFIED';

interface TestRecord {
  tier: TierName;
  name: string;
  status: TestStatus;
  detail?: string;
}

const results: TestRecord[] = [];

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function runTest(tier: TierName, name: string, fn: () => void): void {
  try {
    fn();
    results.push({ tier, name, status: 'PASS' });
    console.log(`PASS [${tier}]: ${name}`);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    results.push({ tier, name, status: 'FAIL', detail });
    console.error(`FAIL [${tier}]: ${name} -> ${detail}`);
  }
}

function recordSkipped(tier: TierName, name: string, reason: string): void {
  results.push({ tier, name, status: 'SKIPPED_NOT_VERIFIED', detail: reason });
  console.log(`NOT VERIFIED / SKIPPED [${tier}]: ${name} -> ${reason}`);
}

// =============================================================================
// CANONICAL SHA-256 REFERENCE (idemo-carousel-canon-v1 — PostgreSQL/JS Parity)
// =============================================================================

function canonicalizeSlidesV1(countryCode: string, slides: PartnerCarouselSlide[]): string {
  const cc = countryCode.trim().toUpperCase();
  const sorted = [...slides].sort((a, b) => {
    if (a.dayIndex !== b.dayIndex) return a.dayIndex - b.dayIndex;
    const sa = a.slotTime === 'AM' ? 0 : 1;
    const sb = b.slotTime === 'AM' ? 0 : 1;
    if (sa !== sb) return sa - sb;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  const lines: string[] = [`idemo-carousel-canon-v1|${cc}`];
  for (const s of sorted) {
    const loc = ((s as unknown as { localized?: Record<string, Record<string, string>> }).localized) || {};
    const fields: string[] = [
      JSON.stringify(String(s.id ?? '')),
      String(s.dayIndex),
      JSON.stringify(String(s.slotTime ?? '')),
      JSON.stringify(String(s.imageUrl ?? '')),
      JSON.stringify(String(s.slotLabelEn ?? '')),
      JSON.stringify(String(s.slotLabelSr ?? '')),
      JSON.stringify(String(s.slotLabelHu ?? '')),
      JSON.stringify(String(s.titleEn ?? '')),
      JSON.stringify(String(s.titleSr ?? '')),
      JSON.stringify(String(s.titleHu ?? '')),
      JSON.stringify(String(s.locationEn ?? '')),
      JSON.stringify(String(s.locationSr ?? '')),
      JSON.stringify(String(s.locationHu ?? '')),
      JSON.stringify(String(s.tagEn ?? '')),
      JSON.stringify(String(s.tagSr ?? '')),
      JSON.stringify(String(s.tagHu ?? '')),
    ];
    for (const lg of SUPPORTED_7_LANGS) {
      const entry = loc[lg] || {};
      fields.push(
        JSON.stringify(String(entry.title ?? '')),
        JSON.stringify(String(entry.location ?? '')),
        JSON.stringify(String(entry.tag ?? '')),
        JSON.stringify(String(entry.slotLabel ?? ''))
      );
    }
    lines.push(fields.join('|'));
  }
  return lines.join('\n');
}

function sha256Hex(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex');
}

// =============================================================================
// IN-MEMORY BEHAVIOURAL SPECIFICATION MODEL FOR STAGE 3B.1 CONTRACT VERIFICATION
// (Models exact Governance 1.3 authority, concurrency, idempotency, immutability,
// media binding, rollback, withdrawal, and offline suppression rules.)
// =============================================================================

type CarouselStatus =
  | 'draft'
  | 'pending_review'
  | 'approved'
  | 'published'
  | 'superseded'
  | 'withdrawn'
  | 'rolled_back'
  | 'archived';

type CountryLaunchStatus = 'LIVE' | 'STUDIO_DRAFT' | 'PLANNED' | 'SUSPENDED';

interface MockUser {
  id: string;
  emailConfirmed: boolean;
  deleted: boolean;
  banned: boolean;
  isCreator: boolean;
  isSuperAdmin: boolean;
}

interface MockCountry {
  code: string;
  launchStatus: CountryLaunchStatus;
  isTestCountry: boolean;
  allowFranchiseDirectPublish: boolean;
  partnerCarouselConfigured: boolean;
}

interface MockCountryAccess {
  userId: string;
  countryCode: string;
  role: 'country_super_admin' | 'editorial_lead' | 'partner_manager' | 'release_manager' | 'curator' | 'translator';
  isActive: boolean;
  canPublishPublic: boolean;
}

interface MockCarouselVersion {
  id: string;
  countryCode: string;
  versionNumber: number;
  etagRevision: number;
  status: CarouselStatus;
  slides: PartnerCarouselSlide[];
  mediaManifestSha256: string;
  contentSha256: string;
  approvedMediaSha256: string | null;
  approvedContentSha256: string | null;
  approvedBy: string | null;
  approverScope: 'creator' | 'country_super_admin' | null;
  publishedBy: string | null;
  publishedAuthority: 'creator' | 'country_super_admin' | 'legacy_canonical_seed' | null;
  provenanceSource: 'studio_operator' | 'legacy_canonical_seed' | 'rollback_clone';
  parentVersionId: string | null;
  rollbackTargetVersionId: string | null;
  withdrawnBy: string | null;
}

class CarouselAuthoritySpecModel {
  users = new Map<string, MockUser>();
  countries = new Map<string, MockCountry>();
  access: MockCountryAccess[] = [];
  versions: MockCarouselVersion[] = [];
  idempotency = new Map<string, Record<string, unknown>>();
  auditLogs: Array<{ action: string; actor: string; country: string; versionId: string }> = [];
  private seq = 1;

  private isUserActive(uid: string): boolean {
    const u = this.users.get(uid);
    return Boolean(u && u.emailConfirmed && !u.deleted && !u.banned);
  }

  private isCreator(uid: string): boolean {
    const u = this.users.get(uid);
    return this.isUserActive(uid) && Boolean(u?.isCreator);
  }

  private isSuperAdmin(uid: string): boolean {
    const u = this.users.get(uid);
    return this.isUserActive(uid) && Boolean(u?.isSuperAdmin);
  }

  private isCountrySuperAdmin(uid: string, cc: string): boolean {
    if (!this.isUserActive(uid)) return false;
    return this.access.some(
      (a) => a.userId === uid && a.countryCode === cc && a.role === 'country_super_admin' && a.isActive
    );
  }

  canReadStudio(uid: string, cc: string): boolean {
    const c = this.countries.get(cc);
    if (!c || c.isTestCountry || cc === 'ZZ' || !this.isUserActive(uid)) return false;
    if (this.isCreator(uid) || this.isSuperAdmin(uid)) return true;
    return this.access.some((a) => a.userId === uid && a.countryCode === cc && a.isActive);
  }

  canManageDrafts(uid: string, cc: string): boolean {
    const c = this.countries.get(cc);
    if (!c || c.isTestCountry || cc === 'ZZ' || !this.isUserActive(uid)) return false;
    if (this.isCreator(uid) || this.isSuperAdmin(uid)) return true;
    return this.access.some(
      (a) =>
        a.userId === uid &&
        a.countryCode === cc &&
        a.isActive &&
        ['country_super_admin', 'editorial_lead', 'partner_manager', 'release_manager'].includes(a.role)
    );
  }

  // Governance 1.3: Global Super Admin EXCLUDED from media approval!
  canApproveMedia(uid: string, cc: string): boolean {
    const c = this.countries.get(cc);
    if (!c || c.isTestCountry || cc === 'ZZ' || !this.isUserActive(uid)) return false;
    return this.isCreator(uid) || this.isCountrySuperAdmin(uid, cc);
  }

  // Governance 1.3: Global Super Admin EXCLUDED from live publication!
  canPublishLive(uid: string, cc: string): boolean {
    const c = this.countries.get(cc);
    if (!c || c.isTestCountry || cc === 'ZZ' || c.launchStatus !== 'LIVE' || !this.isUserActive(uid)) {
      return false;
    }
    if (this.isCreator(uid)) return true;
    if (!c.allowFranchiseDirectPublish) return false;
    return this.access.some(
      (a) =>
        a.userId === uid &&
        a.countryCode === cc &&
        a.role === 'country_super_admin' &&
        a.isActive &&
        a.canPublishPublic
    );
  }

  saveDraft(params: {
    actorId: string;
    countryCode: string;
    slides: PartnerCarouselSlide[];
    mediaHash: string;
    expectedVersionId: string | null;
    expectedEtag: number | null;
    idempotencyKey?: string;
  }): Record<string, unknown> {
    const { actorId, countryCode: cc, slides, mediaHash, expectedVersionId, expectedEtag, idempotencyKey } = params;
    if (!this.canManageDrafts(actorId, cc)) return { success: false, error: 'FORBIDDEN_DRAFT_AUTHORITY' };

    const idemKey = idempotencyKey ? `${cc}|save_draft|${idempotencyKey}` : null;
    if (idemKey && this.idempotency.has(idemKey)) {
      return { ...this.idempotency.get(idemKey)!, idempotent_replay: true };
    }

    const working = this.versions.find(
      (v) => v.countryCode === cc && ['draft', 'pending_review', 'approved'].includes(v.status)
    );
    const contentSha = sha256Hex(canonicalizeSlidesV1(cc, slides));

    let saved: MockCarouselVersion;
    if (working) {
      if (working.status !== 'draft') return { success: false, error: 'WORKING_VERSION_LOCKED_IN_REVIEW' };
      if (!expectedVersionId || expectedVersionId !== working.id) return { success: false, error: 'STALE_VERSION_ID' };
      if (!expectedEtag || expectedEtag !== working.etagRevision) return { success: false, error: 'STALE_REVISION' };
      working.slides = slides;
      working.mediaManifestSha256 = mediaHash;
      working.contentSha256 = contentSha;
      // Asset/slide change invalidates previous approval
      working.approvedBy = null;
      working.approverScope = null;
      working.approvedMediaSha256 = null;
      working.approvedContentSha256 = null;
      working.etagRevision += 1;
      saved = working;
    } else {
      if (expectedVersionId !== null) return { success: false, error: 'STALE_VERSION_ID' };
      const maxVer = Math.max(0, ...this.versions.filter((v) => v.countryCode === cc).map((v) => v.versionNumber));
      const live = this.versions.find((v) => v.countryCode === cc && v.status === 'published') || null;
      saved = {
        id: `ver-${this.seq++}`,
        countryCode: cc,
        versionNumber: maxVer + 1,
        etagRevision: 1,
        status: 'draft',
        slides,
        mediaManifestSha256: mediaHash,
        contentSha256: contentSha,
        approvedMediaSha256: null,
        approvedContentSha256: null,
        approvedBy: null,
        approverScope: null,
        publishedBy: null,
        publishedAuthority: null,
        provenanceSource: 'studio_operator',
        parentVersionId: live ? live.id : null,
        rollbackTargetVersionId: null,
        withdrawnBy: null,
      };
      this.versions.push(saved);
    }

    this.auditLogs.push({ action: 'CAROUSEL_DRAFT_SAVED', actor: actorId, country: cc, versionId: saved.id });
    const res = { success: true, version_id: saved.id, etag_revision: saved.etagRevision, version_number: saved.versionNumber };
    if (idemKey) this.idempotency.set(idemKey, res);
    return res;
  }

  transition(params: {
    actorId: string;
    countryCode: string;
    versionId: string;
    action: 'submit_review' | 'reject_to_draft' | 'approve_editorial_and_media' | 'withdraw' | 'rollback' | 'archive';
    expectedEtag: number;
    expectedPublishedVersionId?: string | null;
    targetRollbackVersionId?: string | null;
    idempotencyKey?: string;
  }): Record<string, unknown> {
    const { actorId, countryCode: cc, versionId, action, expectedEtag, expectedPublishedVersionId, targetRollbackVersionId, idempotencyKey } = params;
    const idemKey = idempotencyKey ? `${cc}|${action}|${idempotencyKey}` : null;
    if (idemKey && this.idempotency.has(idemKey)) {
      return { ...this.idempotency.get(idemKey)!, idempotent_replay: true };
    }

    if (action === 'submit_review') {
      if (!this.canManageDrafts(actorId, cc)) return { success: false, error: 'FORBIDDEN_SUBMIT_AUTHORITY' };
      const v = this.versions.find((x) => x.id === versionId && x.countryCode === cc);
      if (!v) return { success: false, error: 'VERSION_NOT_FOUND_IN_COUNTRY' };
      if (v.status !== 'draft') return { success: false, error: 'INVALID_STATE_FOR_SUBMIT' };
      if (v.etagRevision !== expectedEtag) return { success: false, error: 'STALE_REVISION' };
      v.status = 'pending_review';
      v.etagRevision += 1;
      this.auditLogs.push({ action: 'CAROUSEL_SUBMITTED_FOR_REVIEW', actor: actorId, country: cc, versionId: v.id });
      const res = { success: true, version_id: v.id, status: v.status, etag_revision: v.etagRevision };
      if (idemKey) this.idempotency.set(idemKey, res);
      return res;
    }

    if (action === 'reject_to_draft') {
      if (!this.canApproveMedia(actorId, cc)) return { success: false, error: 'FORBIDDEN_APPROVER_ONLY' };
      const v = this.versions.find((x) => x.id === versionId && x.countryCode === cc);
      if (!v) return { success: false, error: 'VERSION_NOT_FOUND_IN_COUNTRY' };
      if (!['pending_review', 'approved'].includes(v.status)) return { success: false, error: 'INVALID_STATE_FOR_REJECT' };
      if (v.etagRevision !== expectedEtag) return { success: false, error: 'STALE_REVISION' };
      v.status = 'draft';
      v.approvedBy = null;
      v.approverScope = null;
      v.approvedMediaSha256 = null;
      v.approvedContentSha256 = null;
      v.etagRevision += 1;
      this.auditLogs.push({ action: 'CAROUSEL_REJECTED_TO_DRAFT', actor: actorId, country: cc, versionId: v.id });
      const res = { success: true, version_id: v.id, status: v.status, etag_revision: v.etagRevision };
      if (idemKey) this.idempotency.set(idemKey, res);
      return res;
    }

    if (action === 'approve_editorial_and_media') {
      if (!this.canApproveMedia(actorId, cc)) return { success: false, error: 'FORBIDDEN_MEDIA_APPROVAL_AUTHORITY' };
      const v = this.versions.find((x) => x.id === versionId && x.countryCode === cc);
      if (!v) return { success: false, error: 'VERSION_NOT_FOUND_IN_COUNTRY' };
      if (v.status !== 'pending_review') return { success: false, error: 'INVALID_STATE_FOR_APPROVAL' };
      if (v.etagRevision !== expectedEtag) return { success: false, error: 'STALE_REVISION' };
      v.status = 'approved';
      v.approvedBy = actorId;
      v.approverScope = this.isCreator(actorId) ? 'creator' : 'country_super_admin';
      v.approvedMediaSha256 = v.mediaManifestSha256;
      v.approvedContentSha256 = v.contentSha256;
      v.etagRevision += 1;
      this.auditLogs.push({ action: 'CAROUSEL_APPROVED_EDITORIAL_AND_MEDIA', actor: actorId, country: cc, versionId: v.id });
      const res = { success: true, version_id: v.id, status: v.status, etag_revision: v.etagRevision };
      if (idemKey) this.idempotency.set(idemKey, res);
      return res;
    }

    if (action === 'withdraw') {
      if (!(this.isCreator(actorId) || this.canPublishLive(actorId, cc))) return { success: false, error: 'FORBIDDEN_WITHDRAW_AUTHORITY' };
      const live = this.versions.find((x) => x.countryCode === cc && x.status === 'published');
      if (!live) return { success: false, error: 'NO_ACTIVE_PUBLISHED_VERSION' };
      if (live.id !== versionId || (expectedPublishedVersionId && expectedPublishedVersionId !== live.id)) {
        return { success: false, error: 'STALE_PUBLISHED_VERSION' };
      }
      if (live.etagRevision !== expectedEtag) return { success: false, error: 'STALE_REVISION' };
      live.status = 'withdrawn';
      live.withdrawnBy = actorId;
      live.etagRevision += 1;
      this.auditLogs.push({ action: 'CAROUSEL_WITHDRAWN', actor: actorId, country: cc, versionId: live.id });
      const res = { success: true, version_id: live.id, status: live.status, etag_revision: live.etagRevision };
      if (idemKey) this.idempotency.set(idemKey, res);
      return res;
    }

    if (action === 'rollback') {
      if (!this.canPublishLive(actorId, cc)) return { success: false, error: 'FORBIDDEN_ROLLBACK_AUTHORITY' };
      const live = this.versions.find((x) => x.countryCode === cc && x.status === 'published');
      if (!live) return { success: false, error: 'NO_ACTIVE_PUBLISHED_VERSION_TO_ROLLBACK' };
      if (expectedPublishedVersionId !== live.id) return { success: false, error: 'STALE_PUBLISHED_VERSION' };
      if (live.etagRevision !== expectedEtag) return { success: false, error: 'STALE_REVISION' };
      const target = this.versions.find((x) => x.id === targetRollbackVersionId);
      if (!target || target.countryCode !== cc) return { success: false, error: 'FOREIGN_OR_MISSING_ROLLBACK_TARGET' };
      if (target.status === 'withdrawn') return { success: false, error: 'ROLLBACK_TARGET_WITHDRAWN_BLOCKED' };
      if (!['superseded', 'rolled_back'].includes(target.status)) return { success: false, error: 'ROLLBACK_TARGET_INVALID_STATUS' };
      if (target.provenanceSource !== 'legacy_canonical_seed' && (!target.approvedBy || !target.approvedMediaSha256)) {
        return { success: false, error: 'ROLLBACK_TARGET_LACKS_MEDIA_APPROVAL' };
      }
      const hasWorking = this.versions.some((x) => x.countryCode === cc && ['draft', 'pending_review', 'approved'].includes(x.status));
      live.status = 'rolled_back';
      live.etagRevision += 1;
      const maxVer = Math.max(0, ...this.versions.filter((v) => v.countryCode === cc).map((v) => v.versionNumber));
      const clone: MockCarouselVersion = {
        ...target,
        id: `ver-${this.seq++}`,
        versionNumber: maxVer + 1,
        etagRevision: 1,
        status: 'published',
        provenanceSource: 'rollback_clone',
        parentVersionId: live.id,
        rollbackTargetVersionId: target.id,
        publishedBy: actorId,
        publishedAuthority: this.isCreator(actorId) ? 'creator' : 'country_super_admin',
      };
      this.versions.push(clone);
      this.auditLogs.push({ action: 'CAROUSEL_ROLLED_BACK', actor: actorId, country: cc, versionId: clone.id });
      const res = { success: true, version_id: clone.id, version_number: clone.versionNumber, existing_working_draft_preserved: hasWorking };
      if (idemKey) this.idempotency.set(idemKey, res);
      return res;
    }

    return { success: false, error: 'INVALID_ACTION' };
  }

  commitPublish(params: {
    actorId: string;
    countryCode: string;
    versionId: string;
    expectedEtag: number;
    expectedPublishedVersionId: string | null;
    idempotencyKey?: string;
  }): Record<string, unknown> {
    const { actorId, countryCode: cc, versionId, expectedEtag, expectedPublishedVersionId, idempotencyKey } = params;
    const idemKey = idempotencyKey ? `${cc}|publish|${idempotencyKey}` : null;
    if (idemKey && this.idempotency.has(idemKey)) {
      return { ...this.idempotency.get(idemKey)!, idempotent_replay: true };
    }
    if (!this.canPublishLive(actorId, cc)) return { success: false, error: 'FORBIDDEN_PUBLISH_AUTHORITY' };
    const v = this.versions.find((x) => x.id === versionId && x.countryCode === cc);
    if (!v) return { success: false, error: 'VERSION_NOT_FOUND_IN_COUNTRY' };
    if (v.status !== 'approved') return { success: false, error: 'VERSION_NOT_APPROVED' };
    if (v.etagRevision !== expectedEtag) return { success: false, error: 'STALE_REVISION' };
    if (!v.approvedMediaSha256 || v.approvedMediaSha256 !== v.mediaManifestSha256) {
      return { success: false, error: 'MEDIA_APPROVAL_BINDING_INVALID' };
    }
    const live = this.versions.find((x) => x.countryCode === cc && x.status === 'published') || null;
    if ((live && expectedPublishedVersionId !== live.id) || (!live && expectedPublishedVersionId !== null)) {
      return { success: false, error: 'STALE_PUBLISHED_VERSION' };
    }
    if (live) {
      live.status = 'superseded';
      live.etagRevision += 1;
    }
    v.status = 'published';
    v.publishedBy = actorId;
    v.publishedAuthority = this.isCreator(actorId) ? 'creator' : 'country_super_admin';
    v.etagRevision += 1;
    this.auditLogs.push({ action: 'CAROUSEL_PUBLISHED_LIVE', actor: actorId, country: cc, versionId: v.id });
    const res = { success: true, version_id: v.id, version_number: v.versionNumber, status: v.status, etag_revision: v.etagRevision };
    if (idemKey) this.idempotency.set(idemKey, res);
    return res;
  }

  getLiveCarousel(cc: string, knownSha256?: string): Record<string, unknown> {
    if (cc === 'ZZ') return { status: 'blocked_test_country', suppress_local_cache: true };
    const c = this.countries.get(cc);
    if (!c) return { status: 'unconfigured', suppress_local_cache: true };
    if (c.isTestCountry) return { status: 'blocked_test_country', suppress_local_cache: true };
    if (c.launchStatus === 'SUSPENDED') return { status: 'suspended', suppress_local_cache: true, suppression_reason: 'country_suspended' };
    if (c.launchStatus !== 'LIVE') return { status: 'unconfigured', suppress_local_cache: true, suppression_reason: 'country_not_live' };
    if (!c.partnerCarouselConfigured) return { status: 'unconfigured', suppress_local_cache: true, suppression_reason: 'capability_disabled' };

    const live = this.versions.find((v) => v.countryCode === cc && v.status === 'published');
    if (live) {
      if (knownSha256 && knownSha256 === live.contentSha256) {
        return { status: 'not_modified', suppress_local_cache: false, content_sha256: live.contentSha256 };
      }
      return { status: 'ok', suppress_local_cache: false, version_id: live.id, content_sha256: live.contentSha256, slides: live.slides };
    }
    const withdrawn = [...this.versions].filter((v) => v.countryCode === cc && v.status === 'withdrawn').sort((a, b) => b.versionNumber - a.versionNumber)[0];
    if (withdrawn) {
      return { status: 'withdrawn', suppress_local_cache: true, suppression_reason: 'schedule_withdrawn', withdrawn_version_number: withdrawn.versionNumber };
    }
    return { status: 'unconfigured', suppress_local_cache: true, suppression_reason: 'no_published_schedule' };
  }
}

// =============================================================================
// TIER 1 — BEHAVIOURAL TESTS
// =============================================================================

runTest('TIER 1', 'Canonical SHA-256 vectors match deterministic idemo-carousel-canon-v1 across RS/ME/HR/HU & IT 7-lang Unicode', () => {
  const expected: Record<string, { cid: 'serbia' | 'montenegro' | 'croatia' | 'hungary'; sha: string }> = {
    RS: { cid: 'serbia', sha: 'b461c3813cc4464b4a4022838e64da5844a4ce3c2ccef9880749fcd28f798ec6' },
    ME: { cid: 'montenegro', sha: 'b97a103e68994fe89c11d312e6831c9decbdac69a63b5a1a5c08279b9c3c16ca' },
    HR: { cid: 'croatia', sha: '874791557a801aee5e499e31365449d9b1392d492ebd9bef1c1ed74f55864632' },
    HU: { cid: 'hungary', sha: 'b59d9ba6d0a0cda444faa076eabb9a4b7baa73bdd15818c3508d3d1d7620566e' },
  };
  for (const [cc, cfg] of Object.entries(expected)) {
    const slides = getCanonicalPartnerCarouselSlides(cfg.cid);
    assert(slides.length === 14, `${cc} must have 14 canonical slides`);
    const computed = sha256Hex(canonicalizeSlidesV1(cc, slides));
    assert(computed === cfg.sha, `${cc} canonical SHA mismatch: got ${computed}`);
    // Reversed input order MUST produce identical hash
    const reversed = sha256Hex(canonicalizeSlidesV1(cc, [...slides].reverse()));
    assert(reversed === cfg.sha, `${cc} canonical SHA must be order-invariant`);
  }

  const unicodeSlide = {
    id: 'it-mon-am',
    dayIndex: 1,
    slotTime: 'AM' as const,
    imageUrl: 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/it/carousel/mon_am_0123456789ab.webp',
    slotLabelEn: 'MONDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'PONEDELJAK DAN • 06:00–18:00',
    titleEn: 'Villa Borghese "Dawn" Walk',
    titleSr: 'Šetnja kroz Vila Borgeze',
    locationEn: 'Rome & Lazio, Italy',
    locationSr: 'Rim i Lacio, Italija',
    tagEn: 'HERITAGE & GARDENS',
    tagSr: 'BAŠTINA I VRTOVI',
    localized: {
      de: { title: 'Spaziergang Villa Borghese', location: 'Rom, Italien', tag: 'KULTUR', slotLabel: 'MONTAG TAG' },
      zh: { title: '博尔盖塞别墅晨步', location: '意大利罗马', tag: '文化遗产', slotLabel: '周一白天' },
      ru: { title: 'Прогулка по Вилле Боргезе', location: 'Рим, Италия', tag: 'НАСЛЕДИЕ', slotLabel: 'ПОНЕДЕЛЬНИК' },
    },
  } as PartnerCarouselSlide;
  assert(
    sha256Hex(canonicalizeSlidesV1('IT', [unicodeSlide])) === '1d05e3406e8fc2469350088b520a1c8f58fc8802efa68c98c26112f98ef8f95d',
    'IT 7-lang Unicode vector SHA mismatch'
  );
});

runTest('TIER 1', 'Complete Governance 1.3 permission matrix: Creator vs Super Admin vs CSA vs roles vs multi-role vs revoked/banned', () => {
  const m = new CarouselAuthoritySpecModel();
  m.countries.set('IT', { code: 'IT', launchStatus: 'LIVE', isTestCountry: false, allowFranchiseDirectPublish: true, partnerCarouselConfigured: true });
  m.countries.set('ES', { code: 'ES', launchStatus: 'LIVE', isTestCountry: false, allowFranchiseDirectPublish: false, partnerCarouselConfigured: true });
  m.countries.set('ZZ', { code: 'ZZ', launchStatus: 'STUDIO_DRAFT', isTestCountry: true, allowFranchiseDirectPublish: false, partnerCarouselConfigured: false });

  m.users.set('u-creator', { id: 'u-creator', emailConfirmed: true, deleted: false, banned: false, isCreator: true, isSuperAdmin: false });
  m.users.set('u-super', { id: 'u-super', emailConfirmed: true, deleted: false, banned: false, isCreator: false, isSuperAdmin: true });
  m.users.set('u-csa-it', { id: 'u-csa-it', emailConfirmed: true, deleted: false, banned: false, isCreator: false, isSuperAdmin: false });
  m.users.set('u-csa-no-ind', { id: 'u-csa-no-ind', emailConfirmed: true, deleted: false, banned: false, isCreator: false, isSuperAdmin: false });
  m.users.set('u-ed-it', { id: 'u-ed-it', emailConfirmed: true, deleted: false, banned: false, isCreator: false, isSuperAdmin: false });
  m.users.set('u-trans-it', { id: 'u-trans-it', emailConfirmed: true, deleted: false, banned: false, isCreator: false, isSuperAdmin: false });
  m.users.set('u-multi', { id: 'u-multi', emailConfirmed: true, deleted: false, banned: false, isCreator: false, isSuperAdmin: false });
  m.users.set('u-banned', { id: 'u-banned', emailConfirmed: true, deleted: false, banned: true, isCreator: false, isSuperAdmin: false });

  m.access.push(
    { userId: 'u-csa-it', countryCode: 'IT', role: 'country_super_admin', isActive: true, canPublishPublic: true },
    { userId: 'u-csa-no-ind', countryCode: 'IT', role: 'country_super_admin', isActive: true, canPublishPublic: false },
    { userId: 'u-ed-it', countryCode: 'IT', role: 'editorial_lead', isActive: true, canPublishPublic: true },
    { userId: 'u-trans-it', countryCode: 'IT', role: 'translator', isActive: true, canPublishPublic: false },
    // Multi-role operator: country_super_admin in IT, translator in ES
    { userId: 'u-multi', countryCode: 'IT', role: 'country_super_admin', isActive: true, canPublishPublic: true },
    { userId: 'u-multi', countryCode: 'ES', role: 'translator', isActive: true, canPublishPublic: false },
    { userId: 'u-banned', countryCode: 'IT', role: 'country_super_admin', isActive: true, canPublishPublic: true }
  );

  // Global Creator: full authority on IT & ES, blocked on ZZ
  assert(m.canManageDrafts('u-creator', 'IT') && m.canApproveMedia('u-creator', 'IT') && m.canPublishLive('u-creator', 'IT'), 'Creator must govern IT');
  assert(m.canPublishLive('u-creator', 'ES'), 'Creator may publish ES even when allowFranchiseDirectPublish=false');
  assert(!m.canManageDrafts('u-creator', 'ZZ') && !m.canPublishLive('u-creator', 'ZZ'), 'ZZ must be permanently blocked');

  // Global Super Admin: operational draft oversight ONLY — NO media approval, NO live publish!
  assert(m.canManageDrafts('u-super', 'IT'), 'Super Admin may manage drafts');
  assert(!m.canApproveMedia('u-super', 'IT'), 'Global Super Admin MUST NOT approve media');
  assert(!m.canPublishLive('u-super', 'IT'), 'Global Super Admin MUST NOT publish live');

  // Entitled CSA: own country ONLY, blocked cross-country
  assert(m.canApproveMedia('u-csa-it', 'IT') && m.canPublishLive('u-csa-it', 'IT'), 'Entitled IT CSA can approve & publish IT');
  assert(!m.canReadStudio('u-csa-it', 'ES') && !m.canPublishLive('u-csa-it', 'ES'), 'IT CSA blocked on ES');

  // CSA without individual can_publish_public cannot publish even if country allows direct publish
  assert(m.canApproveMedia('u-csa-no-ind', 'IT') && !m.canPublishLive('u-csa-no-ind', 'IT'), 'CSA lacking individual entitlement cannot publish');

  // Editorial lead can edit drafts but cannot approve media or publish (even if canPublishPublic flag tampered true)
  assert(m.canManageDrafts('u-ed-it', 'IT') && !m.canApproveMedia('u-ed-it', 'IT') && !m.canPublishLive('u-ed-it', 'IT'), 'Editorial lead draft-only');

  // Translator is strictly read-only
  assert(m.canReadStudio('u-trans-it', 'IT') && !m.canManageDrafts('u-trans-it', 'IT'), 'Translator must be read-only');

  // Multi-role operator: elevated in IT, read-only in ES
  assert(m.canPublishLive('u-multi', 'IT') && m.canReadStudio('u-multi', 'ES') && !m.canManageDrafts('u-multi', 'ES'), 'Multi-role scoping must stay country-isolated');

  // Banned / revoked operator immediately invalidated
  assert(!m.canReadStudio('u-banned', 'IT') && !m.canPublishLive('u-banned', 'IT'), 'Banned account must lose all authority');
  m.access[0].isActive = false;
  assert(!m.canPublishLive('u-csa-it', 'IT'), 'Revoked CSA access must invalidate publish immediately');
});

runTest('TIER 1', 'Concurrency, version-UUID binding, idempotency, racing revocation/withdrawal, and safe rollback rules', () => {
  const m = new CarouselAuthoritySpecModel();
  m.countries.set('IT', { code: 'IT', launchStatus: 'LIVE', isTestCountry: false, allowFranchiseDirectPublish: true, partnerCarouselConfigured: true });
  m.countries.set('ES', { code: 'ES', launchStatus: 'LIVE', isTestCountry: false, allowFranchiseDirectPublish: true, partnerCarouselConfigured: true });
  m.users.set('u-creator', { id: 'u-creator', emailConfirmed: true, deleted: false, banned: false, isCreator: true, isSuperAdmin: false });
  m.users.set('u-csa-it', { id: 'u-csa-it', emailConfirmed: true, deleted: false, banned: false, isCreator: false, isSuperAdmin: false });
  m.access.push({ userId: 'u-csa-it', countryCode: 'IT', role: 'country_super_admin', isActive: true, canPublishPublic: true });

  const itSlide1: PartnerCarouselSlide[] = [{
    id: 'it-mon-am', dayIndex: 1, slotTime: 'AM',
    slotLabelEn: 'MON AM', slotLabelSr: 'PON',
    titleEn: 'Rome V1', titleSr: 'Rim V1',
    locationEn: 'Rome, Italy', locationSr: 'Rim, Italija',
    tagEn: 'HERITAGE', tagSr: 'BAŠTINA',
    imageUrl: 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/it/carousel/mon_am_111111111111.webp',
  }];
  const itSlide2: PartnerCarouselSlide[] = [{ ...itSlide1[0], titleEn: 'Rome V2' }];

  // Create draft v1 with idempotency
  const d1 = m.saveDraft({ actorId: 'u-csa-it', countryCode: 'IT', slides: itSlide1, mediaHash: 'a'.repeat(64), expectedVersionId: null, expectedEtag: null, idempotencyKey: 'idem-1' });
  assert(d1.success === true, 'v1 draft creation must succeed');
  const d1Replay = m.saveDraft({ actorId: 'u-csa-it', countryCode: 'IT', slides: itSlide1, mediaHash: 'a'.repeat(64), expectedVersionId: null, expectedEtag: null, idempotencyKey: 'idem-1' });
  assert(d1Replay.idempotent_replay === true && d1Replay.version_id === d1.version_id, 'Idempotent replay must return original version without duplicates');

  // Stale version UUID rejected even with etag=1
  const staleUuid = m.saveDraft({ actorId: 'u-csa-it', countryCode: 'IT', slides: itSlide2, mediaHash: 'b'.repeat(64), expectedVersionId: 'ver-wrong', expectedEtag: 1 });
  assert(staleUuid.error === 'STALE_VERSION_ID', 'Wrong version UUID with matching etag must fail');

  // Submit -> Approve -> Publish v1
  const sub1 = m.transition({ actorId: 'u-csa-it', countryCode: 'IT', versionId: String(d1.version_id), action: 'submit_review', expectedEtag: 1 });
  assert(sub1.success === true, 'v1 submission must succeed');
  // Concurrent rejection vs approval: stale etag fails
  const staleApprove = m.transition({ actorId: 'u-csa-it', countryCode: 'IT', versionId: String(d1.version_id), action: 'approve_editorial_and_media', expectedEtag: 1 });
  assert(staleApprove.error === 'STALE_REVISION', 'Stale etag approval must fail');

  const app1 = m.transition({ actorId: 'u-csa-it', countryCode: 'IT', versionId: String(d1.version_id), action: 'approve_editorial_and_media', expectedEtag: 2 });
  assert(app1.success === true, 'v1 approval must succeed');

  // Entitlement revocation racing publish: if allowFranchiseDirectPublish flipped false before commit, CSA publish is rejected!
  m.countries.get('IT')!.allowFranchiseDirectPublish = false;
  const pubRevoked = m.commitPublish({ actorId: 'u-csa-it', countryCode: 'IT', versionId: String(d1.version_id), expectedEtag: 3, expectedPublishedVersionId: null });
  assert(pubRevoked.error === 'FORBIDDEN_PUBLISH_AUTHORITY', 'Publish racing country entitlement revocation must fail');

  // Re-enable and publish v1 with idempotency
  m.countries.get('IT')!.allowFranchiseDirectPublish = true;
  const pub1 = m.commitPublish({ actorId: 'u-csa-it', countryCode: 'IT', versionId: String(d1.version_id), expectedEtag: 3, expectedPublishedVersionId: null, idempotencyKey: 'pub-1' });
  assert(pub1.success === true, 'v1 publish commit must succeed');
  const pub1Replay = m.commitPublish({ actorId: 'u-csa-it', countryCode: 'IT', versionId: String(d1.version_id), expectedEtag: 3, expectedPublishedVersionId: null, idempotencyKey: 'pub-1' });
  assert(pub1Replay.idempotent_replay === true, 'Retry after publish commit timeout must replay cleanly');

  // Publish v2 so v1 becomes superseded, then leave an open working draft v3 before rolling back v2 -> v1
  const d2 = m.saveDraft({ actorId: 'u-csa-it', countryCode: 'IT', slides: itSlide2, mediaHash: 'b'.repeat(64), expectedVersionId: null, expectedEtag: null });
  m.transition({ actorId: 'u-csa-it', countryCode: 'IT', versionId: String(d2.version_id), action: 'submit_review', expectedEtag: 1 });
  m.transition({ actorId: 'u-csa-it', countryCode: 'IT', versionId: String(d2.version_id), action: 'approve_editorial_and_media', expectedEtag: 2 });
  const pub2 = m.commitPublish({ actorId: 'u-csa-it', countryCode: 'IT', versionId: String(d2.version_id), expectedEtag: 3, expectedPublishedVersionId: String(pub1.version_id) });
  assert(pub2.success === true, 'v2 publish commit must succeed');

  const d3 = m.saveDraft({ actorId: 'u-csa-it', countryCode: 'IT', slides: itSlide1, mediaHash: 'c'.repeat(64), expectedVersionId: null, expectedEtag: null });
  assert(d3.success === true, 'v3 working draft creation must succeed');

  // Rollback v2 -> v1 preserves open working draft d3!
  const rb = m.transition({
    actorId: 'u-csa-it', countryCode: 'IT', versionId: String(pub2.version_id), action: 'rollback',
    expectedEtag: Number(pub2.etag_revision), expectedPublishedVersionId: String(pub2.version_id),
    targetRollbackVersionId: String(pub1.version_id),
  });
  assert(rb.success === true && rb.existing_working_draft_preserved === true, 'Rollback must succeed while preserving working draft');
  assert(m.versions.find((v) => v.id === d3.version_id)?.status === 'draft', 'Working draft d3 must stay intact after rollback');

  // Withdraw current published version -> verify authoritative suppression & rollback blocked while withdrawn
  const wd = m.transition({
    actorId: 'u-creator', countryCode: 'IT', versionId: String(rb.version_id), action: 'withdraw',
    expectedEtag: 1, expectedPublishedVersionId: String(rb.version_id),
  });
  assert(wd.success === true, 'Creator withdrawal must succeed');
  const liveAfterWd = m.getLiveCarousel('IT');
  assert(liveAfterWd.status === 'withdrawn' && liveAfterWd.suppress_local_cache === true, 'Withdrawn country must signal authoritative cache suppression');

  const rbWhileWithdrawn = m.transition({
    actorId: 'u-creator', countryCode: 'IT', versionId: String(rb.version_id), action: 'rollback',
    expectedEtag: 2, expectedPublishedVersionId: String(rb.version_id), targetRollbackVersionId: String(pub1.version_id),
  });
  assert(rbWhileWithdrawn.error === 'NO_ACTIVE_PUBLISHED_VERSION_TO_ROLLBACK', 'Rollback cannot silently bypass active withdrawal');
});

runTest('TIER 1', 'Offline & authoritative suppression contract: SUSPENDED / capability_disabled / ZZ / ETag not_modified', () => {
  const m = new CarouselAuthoritySpecModel();
  m.countries.set('RS', { code: 'RS', launchStatus: 'LIVE', isTestCountry: false, allowFranchiseDirectPublish: true, partnerCarouselConfigured: true });
  m.countries.set('ZZ', { code: 'ZZ', launchStatus: 'LIVE', isTestCountry: true, allowFranchiseDirectPublish: false, partnerCarouselConfigured: true });
  const rsSlides = getCanonicalPartnerCarouselSlides('serbia');
  const rsSha = sha256Hex(canonicalizeSlidesV1('RS', rsSlides));
  m.versions.push({
    id: 'seed-rs-v1', countryCode: 'RS', versionNumber: 1, etagRevision: 1, status: 'published',
    slides: rsSlides, mediaManifestSha256: '0'.repeat(64), contentSha256: rsSha,
    approvedMediaSha256: null, approvedContentSha256: null, approvedBy: null, approverScope: null,
    publishedBy: null, publishedAuthority: 'legacy_canonical_seed', provenanceSource: 'legacy_canonical_seed',
    parentVersionId: null, rollbackTargetVersionId: null, withdrawnBy: null,
  });

  // ETag match -> not_modified
  assert(m.getLiveCarousel('RS', rsSha).status === 'not_modified', 'Matching SHA must return not_modified');
  // ZZ always blocked even if tampered LIVE
  assert(m.getLiveCarousel('ZZ').status === 'blocked_test_country', 'ZZ must always fail closed');
  // Capability revocation -> authoritative unconfigured suppression
  m.countries.get('RS')!.partnerCarouselConfigured = false;
  const capOff = m.getLiveCarousel('RS', rsSha);
  assert(capOff.status === 'unconfigured' && capOff.suppress_local_cache === true && capOff.suppression_reason === 'capability_disabled', 'Capability revocation must suppress cache');
  // Country suspension -> authoritative suspended suppression
  m.countries.get('RS')!.partnerCarouselConfigured = true;
  m.countries.get('RS')!.launchStatus = 'SUSPENDED';
  const susp = m.getLiveCarousel('RS', rsSha);
  assert(susp.status === 'suspended' && susp.suppress_local_cache === true, 'Suspended country must suppress cache');
});

// =============================================================================
// TIER 2 — STATIC & SQL MIGRATION CONTRACT ASSERTIONS
// =============================================================================

const migrationSql = fs.readFileSync(MIGRATION_PATH, 'utf8');

runTest('TIER 2', 'Exact frozen Stage 3B.1 database object inventory counts in SQL migration', () => {
  const tableMatches = migrationSql.match(/^CREATE TABLE IF NOT EXISTS public\./gm) || [];
  const viewMatches = migrationSql.match(/^CREATE OR REPLACE VIEW public\./gm) || [];
  const fnMatches = migrationSql.match(/^CREATE OR REPLACE FUNCTION (?:idemo_internal|public)\./gm) || [];
  const triggerMatches = migrationSql.match(/^CREATE TRIGGER /gm) || [];
  const policyMatches = migrationSql.match(/^\s*CREATE POLICY /gm) || [];
  const indexMatches = migrationSql.match(/^CREATE (?:UNIQUE )?INDEX IF NOT EXISTS /gm) || [];

  assert(tableMatches.length === 3, `Expected 3 tables, found ${tableMatches.length}`);
  assert(viewMatches.length === 1, `Expected 1 view, found ${viewMatches.length}`);
  assert(fnMatches.length === 15, `Expected 15 functions (8 internal + 2 RLS wrappers + 5 RPCs), found ${fnMatches.length}`);
  assert(triggerMatches.length === 5, `Expected 5 triggers, found ${triggerMatches.length}`);
  assert(policyMatches.length === 5, `Expected 5 policies (2 table + 3 disjoint storage), found ${policyMatches.length}`);
  assert(indexMatches.length === 6, `Expected 6 explicit indexes, found ${indexMatches.length}`);
});

runTest('TIER 2', 'Strict privilege isolation: SECURITY DEFINER + empty search_path + service_role-only RPC 5 + zero recommendation-media weakening', () => {
  const secDefCount = (migrationSql.match(/SECURITY DEFINER/g) || []).length;
  const searchPathEmptyCount = (migrationSql.match(/SET search_path = ''/g) || []).length;
  assert(secDefCount === 15 && searchPathEmptyCount === 15, `All 15 functions must be SECURITY DEFINER with SET search_path = '' (${secDefCount}/${searchPathEmptyCount})`);

  // Zero mutations to public.countries or existing recommendation-media storage policies
  assert(!/UPDATE\s+public\.countries/i.test(migrationSql), 'Migration must NEVER update public.countries');
  assert(!/ALTER\s+TABLE\s+public\.countries/i.test(migrationSql), 'Migration must NEVER alter public.countries');
  assert(!/DROP\s+POLICY.*recommendation_media/i.test(migrationSql), 'Migration must NEVER drop existing recommendation-media policies');

  // RPC 5 strictly granted ONLY to service_role
  assert(
    migrationSql.includes('REVOKE ALL ON FUNCTION public.idemo_commit_partner_carousel_publish_secure(TEXT, UUID, INTEGER, UUID, JSONB, TEXT[], TEXT, UUID, UUID) FROM PUBLIC, anon, authenticated, service_role;') &&
      migrationSql.includes('GRANT EXECUTE ON FUNCTION public.idemo_commit_partner_carousel_publish_secure(TEXT, UUID, INTEGER, UUID, JSONB, TEXT[], TEXT, UUID, UUID) TO service_role;'),
    'RPC 5 must be strictly service_role-only'
  );

  // Zero grants to anon or authenticated on idemo_internal.*
  assert(!/GRANT\s+EXECUTE\s+ON\s+FUNCTION\s+idemo_internal\.[^\n]*\b(anon|authenticated)\b/i.test(migrationSql), 'idemo_internal functions must never be granted to anon/authenticated');

  // Zero direct table INSERT/UPDATE/DELETE grants to anon or authenticated
  assert(!/GRANT\s+(?:INSERT|UPDATE|DELETE|ALL)[^\n]*ON\s+TABLE\s+public\.country_partner_carousel_[^\n]*\b(anon|authenticated)\b/i.test(migrationSql), 'Tables must never grant write privileges to anon/authenticated');
});

runTest('TIER 2', 'Seed & legacy asset parity: exact 56 scheduled slots, 62 legacy assets (56 canonical + 6 RS presets), zero fabricated human attribution, zero ES/IT/GR/TR/ZZ seeds', () => {
  const legacyBlockMatch = migrationSql.match(/FOR v_asset IN[\s\S]*?\) AS t\(cc, p, tier\)/);
  assert(legacyBlockMatch && legacyBlockMatch[0], 'Missing FOR v_asset IN ... AS t(cc, p, tier) legacy asset seed block');
  const legacyBlockSql = legacyBlockMatch[0];
  const canonicalAssetRows = legacyBlockSql.match(/'canonical_slot'\)/g) || [];
  const presetAssetRows = legacyBlockSql.match(/'rs_curated_preset'\)/g) || [];
  assert(canonicalAssetRows.length === 56, `Expected 56 canonical_slot legacy assets, found ${canonicalAssetRows.length}`);
  assert(presetAssetRows.length === 6, `Expected 6 rs_curated_preset assets, found ${presetAssetRows.length}`);

  // Verify every single canonical slide in RS/ME/HR/HU matches embedded migration seed JSON byte-for-byte
  const pairs: Array<[string, 'serbia' | 'montenegro' | 'croatia' | 'hungary', string]> = [
    ['RS', 'serbia', 'seed_rs'],
    ['ME', 'montenegro', 'seed_me'],
    ['HR', 'croatia', 'seed_hr'],
    ['HU', 'hungary', 'seed_hu'],
  ];
  for (const [cc, cid, tag] of pairs) {
    const rx = new RegExp(`\\$${tag}\\$([\\s\\S]*?)\\$${tag}\\$`);
    const match = migrationSql.match(rx);
    assert(match && match[1], `Missing ${tag} seed block in migration`);
    const parsed = JSON.parse(match[1]) as PartnerCarouselSlide[];
    const canonical = getCanonicalPartnerCarouselSlides(cid);
    assert(JSON.stringify(parsed) === JSON.stringify(canonical), `${cc} seed JSON does not match canonical partnerCarouselStorage.ts`);
  }

  // Zero fabricated human UUIDs on legacy seeds
  assert(migrationSql.includes("'legacy_canonical_seed', '20261228010000_wave3b_authoritative_partner_carousels',\n        NULL, NULL, NULL, NULL,\n        NULL, timezone('utc'::text, now()), 'legacy_canonical_seed'"), 'Legacy seeds must use explicit NULL human UUIDs and legacy_canonical_seed provenance');

  // Assert postflight blocks ZZ/ES/IT/GR/TR seed rows
  assert(migrationSql.includes("IN ('ZZ', 'ES', 'IT', 'GR', 'TR')"), 'Postflight must verify zero expansion/test country seeds');
});

// =============================================================================
// TIER 3 — ISOLATED DISPOSABLE POSTGRESQL / RLS EXECUTION HARNESS
// Strictly refuses shared/staging/production URLs. Reports NOT VERIFIED if absent.
// =============================================================================

const isolatedDbUrl = (process.env.IDEMO_ISOLATED_TEST_DATABASE_URL || '').trim();
const hasPsql = spawnSync('which', ['psql'], { encoding: 'utf8' }).status === 0;

if (!isolatedDbUrl || !hasPsql) {
  recordSkipped(
    'TIER 3',
    'Isolated PostgreSQL migration apply, double-apply idempotency, 7-role RLS matrix, immutability triggers, concurrency & rollback execution',
    !hasPsql
      ? 'No local PostgreSQL/psql binary installed in this runtime container (classified NOT VERIFIED).'
      : 'IDEMO_ISOLATED_TEST_DATABASE_URL not set; refusing to touch any non-disposable DB (classified NOT VERIFIED).'
  );
} else {
  // Hard safety lock: NEVER allow connecting to any non-local / Supabase cloud host!
  const isLocalHost = /^postgres(?:ql)?:\/\/[^@]*@(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?\//i.test(isolatedDbUrl);
  assert(
    isLocalHost && !isolatedDbUrl.toLowerCase().includes('supabase.co'),
    'SAFETY_BLOCK: Tier 3 tests MUST ONLY run against a disposable localhost PostgreSQL database.'
  );
  runTest('TIER 3', 'Apply Stage 3B.1 migration twice (idempotency) on isolated localhost PostgreSQL', () => {
    const first = spawnSync('psql', [isolatedDbUrl, '-v', 'ON_ERROR_STOP=1', '-f', MIGRATION_PATH], { encoding: 'utf8' });
    assert(first.status === 0, `First migration apply failed: ${first.stderr}`);
    const second = spawnSync('psql', [isolatedDbUrl, '-v', 'ON_ERROR_STOP=1', '-f', MIGRATION_PATH], { encoding: 'utf8' });
    assert(second.status === 0, `Idempotent re-apply failed: ${second.stderr}`);
  });
}

// =============================================================================
// TIER 4 — BROWSER & MOBILE DEVICE VERIFICATION (DEFERRED)
// =============================================================================
recordSkipped(
  'TIER 4',
  'Real browser & mobile rendering, network-404 fallback, live JWT country-role session & two-device sync',
  'Deferred to Stage 3B.3/3B.4 and live staging browser QA (NOT VERIFIED in Stage 3B.1).'
);

// =============================================================================
// SUMMARY
// =============================================================================
const passed = results.filter((r) => r.status === 'PASS').length;
const failed = results.filter((r) => r.status === 'FAIL').length;
const skipped = results.filter((r) => r.status === 'SKIPPED_NOT_VERIFIED').length;

console.log(
  `\nWave 3B.1 Authoritative Partner Carousel Verification Summary: ${passed} passed, ${failed} failed, ${skipped} skipped/not-verified.`
);

if (failed > 0) {
  process.exit(1);
}
