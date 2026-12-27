/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Bulk Premium Media Import Engine (ZIP + media_manifest.json)
 * Governance Version: 1.2 (Principle 40 — Human-Only Media Change Authority)
 *
 * Reuses existing `fflate` (ZIP extraction), existing private Supabase Storage
 * bucket (`recommendation-media`), and existing media approval metadata contract
 * (`metadata.mediaApproval` + `metadata.mediaGallery`).
 *
 * Security & Governance Guarantees:
 *   - Strict ZIP size, entry-count, single-file (5 MB), and zip-bomb caps
 *   - Strict RIFF....WEBP binary header verification (never trusts extension alone)
 *   - SHA-256 content fingerprinting to catch duplicate images even under different names
 *   - Strict country code + recommendation ID ownership checks (zero cross-country mixing)
 *   - Already human-approved media is flagged as PROTECTED and never auto-replaced
 *   - Unmatched recommendations remain pending (never fabricated or auto-filled)
 *   - Every upload & DB association requires explicit human approval action
 */

import { unzipSync } from 'fflate';
import { Recommendation } from '../types';
import {
  approveMediaChangeSecure,
  extractPersistedMediaApproval,
} from './recommendationMediaService';
import {
  CountryPersistedReadinessSummary,
  isMissingBackendFunctionError,
} from './countryOnboardingSelfService';

export const BULK_MEDIA_STORAGE_BUCKET = 'recommendation-media';
export const BULK_MEDIA_MAX_ZIP_BYTES = 150 * 1024 * 1024; // 150 MB archive cap
export const BULK_MEDIA_MAX_FILE_BYTES = 5 * 1024 * 1024; // Matches `recommendation-media` 5 MB bucket limit
export const BULK_MEDIA_MAX_TOTAL_UNCOMPRESSED_BYTES = 250 * 1024 * 1024; // Zip-bomb guard
export const BULK_MEDIA_MAX_ENTRIES = 400;

export type BulkMediaRole = 'hero' | 'gallery';

export interface MediaManifestRawItem {
  id?: string;
  recommendationId?: string;
  recommendation_id?: string;
  sourceId?: string;
  source_id?: string;
  key?: string;
  role?: string;
  file?: string;
  filename?: string;
  path?: string;
  filePath?: string;
  file_path?: string;
  webp_path?: string;
  webpPath?: string;
  webp_file?: string;
  image_file?: string;
  hero?: Record<string, unknown>;
  sortOrder?: number;
  sort_order?: number;
  attributionText?: string;
  attribution_text?: string;
  attribution?: string;
  credit?: string;
  creatorName?: string;
  creator_name?: string;
  creator?: string;
  photographer?: string;
  photographerCredit?: string;
  licenseType?: string;
  license_type?: string;
  licenceType?: string;
  licence_type?: string;
  license?: string;
  licence?: string;
  usageRights?: string;
  usage_rights?: string;
  provenanceSource?: string;
  provenance_source?: string;
  provenance?: string;
  source?: string;
  acquisitionMethod?: string;
  acquisition_method?: string;
  sourceUrl?: string;
  source_url?: string;
  altTextEn?: string;
  alt_text_en?: string;
  altText?: string;
  alt_text?: string;
  countryCode?: string;
  country_code?: string;
  gallery?: Array<Record<string, unknown>>;
}

export interface ParsedMediaAssetItem {
  id: string;
  recommendationId: string;
  role: BulkMediaRole;
  sortOrder: number;
  zipPath: string;
  filename: string;
  bytes: Uint8Array;
  byteSize: number;
  sha256: string;
  previewUrl: string; // Local blob URL for visual review before upload
  attributionText: string;
  creatorName: string;
  licenseType: string;
  provenanceSource: string;
  acquisitionMethod: string;
  sourceUrl: string;
  altTextEn: string;
  errors: string[];
}

export type BulkMediaMatchStatus =
  | 'ready_for_review'
  | 'already_approved_protected'
  | 'blocked';

export interface BulkMediaRecommendationBundle {
  recommendationId: string;
  title: string;
  location: string;
  mandatoryRoots: boolean;
  existingImageUrl: string;
  alreadyApproved: boolean;
  existingApprover?: string;
  existingApprovedAt?: string;
  status: BulkMediaMatchStatus;
  hero: ParsedMediaAssetItem | null;
  gallery: ParsedMediaAssetItem[];
  blockers: string[];
  warnings: string[];
}

export interface BulkMediaIssue {
  severity: 'error' | 'warning';
  code: string;
  recommendationId?: string;
  file?: string;
  message: string;
}

export interface UnmatchedPendingRecommendation {
  recommendationId: string;
  title: string;
  mandatoryRoots: boolean;
  alreadyApproved: boolean;
  issueSummary: string;
}

export interface BulkMediaZipInspectionResult {
  ok: boolean;
  fatalError?: string;
  archiveName: string;
  manifestCountryCode: string;
  targetCountryCode: string;
  manifestSchemaVersion: string;
  totalWebpFilesInZip: number;
  manifestEntriesCount: number;
  bundles: BulkMediaRecommendationBundle[];
  unmatchedRecommendations: UnmatchedPendingRecommendation[];
  issues: BulkMediaIssue[];
  unlistedZipFiles: string[];
  eligibleCount: number;
  protectedCount: number;
  blockedCount: number;
}

export interface PersistedRecMediaSnapshot {
  sourceId: string;
  title: string;
  location: string;
  imageUrl: string;
  mandatoryRoots: boolean;
  alreadyApproved: boolean;
  existingApprover?: string;
  existingApprovedAt?: string;
  existingSha256?: string;
  galleryCount: number;
}

export interface CommitRecommendationMediaResult {
  recommendationId: string;
  success: boolean;
  skippedProtected?: boolean;
  heroStorageRef?: string;
  galleryCount?: number;
  approverAuthorityScope?: 'creator' | 'country_super_admin';
  errorCode?: string;
  errorMessage?: string;
  backendPending?: boolean;
}

const FORBIDDEN_PLACEHOLDER_PATTERN =
  /(placeholder|via\.placeholder|placehold\.co|dummyimage|picsum\.photos|lorempixel|loremflickr|unsplash\.com|pexels\.com|pixabay\.com|shutterstock|gettyimages|istockphoto|stock-photo|stock_photo|default-hero|sample-image|no-image|coming-soon)/i;

/**
 * Verifies genuine RIFF....WEBP binary signature (12-byte WebP container header).
 */
export function isValidWebpBinary(bytes: Uint8Array): boolean {
  if (!bytes || bytes.byteLength < 16) return false;
  return (
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50 // P
  );
}

/**
 * Computes lowercase 64-char hex SHA-256 digest of a binary buffer.
 */
export async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function normalizeZipPath(rawPath: string): string | null {
  const cleaned = String(rawPath || '')
    .replace(/\\/g, '/')
    .replace(/^\.\/+/, '')
    .replace(/^\/+/, '')
    .trim();
  if (!cleaned) return null;
  if (cleaned.includes('..') || cleaned.includes('\0')) return null;
  return cleaned;
}

function isIgnorableArchiveEntry(path: string): boolean {
  const lower = path.toLowerCase();
  return (
    path.endsWith('/') ||
    lower.startsWith('__macosx/') ||
    lower.includes('/__macosx/') ||
    lower.endsWith('/.ds_store') ||
    lower === '.ds_store' ||
    lower.endsWith('/thumbs.db') ||
    lower === 'thumbs.db'
  );
}

function sanitizeStorageSegment(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

/**
 * Builds deterministic, country-scoped path inside existing `recommendation-media` bucket.
 * Matches server-side Storage RLS and `idemo_apply_recommendation_media_approval_secure`.
 */
export function buildCountryMediaStoragePath(
  countryCode: string,
  recommendationId: string,
  role: BulkMediaRole,
  sha256: string,
  galleryOrder = 1
): { objectPath: string; storageRef: string } {
  const ccLower = String(countryCode || '').trim().toLowerCase();
  const safeRec = sanitizeStorageSegment(recommendationId) || 'rec';
  const shortHash = String(sha256 || '').toLowerCase().slice(0, 16);
  const fileLabel =
    role === 'hero'
      ? `hero_${shortHash}.webp`
      : `gallery_${Math.max(1, Math.min(999, Math.trunc(galleryOrder)))}_${shortHash}.webp`;
  const objectPath = `countries/${ccLower}/${safeRec}/${fileLabel}`;
  return {
    objectPath,
    storageRef: `${BULK_MEDIA_STORAGE_BUCKET}/${objectPath}`,
  };
}

/**
 * Checks whether a recommendation ID clearly carries a foreign country prefix
 * (e.g., `HR-01` or `RS-04` inside an `ES` import).
 */
function detectForeignPrefixFromRecId(recId: string, targetCountryCode: string): string | null {
  const match = String(recId || '').trim().toUpperCase().match(/^([A-Z]{2})[-_]\d+/);
  if (!match) return null;
  const prefix = match[1];
  if (prefix !== targetCountryCode.toUpperCase()) {
    return prefix;
  }
  return null;
}

/**
 * Loads authoritative per-recommendation media snapshots for a country from Supabase
 * when available, falling back cleanly to the in-memory Studio recommendations list.
 */
export async function loadCountryMediaSnapshots(
  supabase: any,
  countryCode: string,
  fallbackRecs: Recommendation[]
): Promise<Map<string, PersistedRecMediaSnapshot>> {
  const cc = String(countryCode || '').trim().toUpperCase();
  const map = new Map<string, PersistedRecMediaSnapshot>();

  for (const r of fallbackRecs) {
    if (!r?.id) continue;
    const approval = r.mediaApproval ?? null;
    const approved = Boolean(
      approval &&
        approval.status === 'approved' &&
        approval.approvedImageUrl &&
        String(r.image || '').trim() !== ''
    );
    map.set(r.id.toUpperCase(), {
      sourceId: r.id,
      title: r.title || r.id,
      location: r.location || cc,
      imageUrl: String(r.image || '').trim(),
      mandatoryRoots: Boolean((r as any).mandatoryRoots),
      alreadyApproved: approved,
      existingApprover: approval?.approvingHuman,
      existingApprovedAt: approval?.approvalTimestamp,
      galleryCount: 0,
    });
  }

  if (!supabase || typeof supabase.from !== 'function') {
    return map;
  }

  try {
    const { data, error } = await supabase
      .from('recommendations')
      .select('source_id, title_en, location_en, image_url, metadata')
      .eq('country_code', cc);

    if (!error && Array.isArray(data)) {
      for (const row of data as Array<Record<string, any>>) {
        const sid = String(row.source_id || '').trim();
        if (!sid) continue;
        const meta =
          row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
            ? (row.metadata as Record<string, any>)
            : {};
        const persistedApproval = extractPersistedMediaApproval(meta);
        const imageUrl = String(row.image_url || '').trim();
        const alreadyApproved =
          imageUrl !== '' &&
          (persistedApproval?.status === 'approved' ||
            String(meta.mediaReviewStatus || '').trim().toUpperCase() === 'HUMAN_APPROVED');
        const gallery = Array.isArray(meta.mediaGallery) ? meta.mediaGallery : [];

        map.set(sid.toUpperCase(), {
          sourceId: sid,
          title: String(row.title_en || map.get(sid.toUpperCase())?.title || sid),
          location: String(row.location_en || map.get(sid.toUpperCase())?.location || cc),
          imageUrl,
          mandatoryRoots: String(meta.mandatoryRoots || '').toLowerCase() === 'true' || meta.mandatoryRoots === true,
          alreadyApproved,
          existingApprover:
            persistedApproval?.approvingHuman ||
            (typeof meta.mediaApprovedBy === 'string' ? meta.mediaApprovedBy : undefined),
          existingApprovedAt:
            persistedApproval?.approvalTimestamp ||
            (typeof meta.mediaApprovedAt === 'string' ? meta.mediaApprovedAt : undefined),
          existingSha256:
            typeof meta.mediaApproval?.sha256 === 'string'
              ? String(meta.mediaApproval.sha256).toLowerCase()
              : undefined,
          galleryCount: gallery.length,
        });
      }
    }
  } catch {
    // Non-fatal fallback to Studio in-memory recommendations
  }

  return map;
}

/**
 * Generates a downloadable, clean `media_manifest.json` template tailored to the
 * active country's recommendations (especially missing/pending ones).
 */
export function buildCountryMediaManifestTemplate(
  countryCode: string,
  countryName: string,
  recommendations: Array<{ sourceId: string; title: string; alreadyApproved?: boolean }>
): Record<string, unknown> {
  const cc = String(countryCode || '').trim().toUpperCase();
  const pendingFirst = [
    ...recommendations.filter((r) => !r.alreadyApproved),
    ...recommendations.filter((r) => r.alreadyApproved),
  ];
  const sampleTargets =
    pendingFirst.length > 0
      ? pendingFirst.slice(0, 5)
      : [
          { sourceId: `${cc}-01`, title: `Signature Landmark 1 (${countryName})` },
          { sourceId: `${cc}-02`, title: `Curated Experience 2 (${countryName})` },
        ];

  return {
    schemaVersion: 'IDEMO-media-manifest-v1',
    countryCode: cc,
    notes: `Place this media_manifest.json and your WebP files in one ZIP archive for ${countryName} (${cc}). Replace all attribution, licenseType, and provenanceSource values with verified facts before uploading.`,
    items: sampleTargets.map((item, idx) => ({
      recommendationId: item.sourceId,
      role: 'hero',
      file: `${item.sourceId}_hero.webp`,
      attributionText: `Photo © Photographer Name / ${countryName} Archive`,
      creatorName: 'Photographer Name',
      licenseType: 'Editorial-Commissioned',
      provenanceSource: `IDEMO ${countryName} Curated Photography`,
      acquisitionMethod: 'commissioned',
      sourceUrl: '',
      altTextEn: `${item.title} in ${countryName}`,
      ...(idx === 0
        ? {
            gallery: [
              {
                file: `${item.sourceId}_gallery_1.webp`,
                sortOrder: 1,
                attributionText: `Photo © Photographer Name / ${countryName} Archive`,
                creatorName: 'Photographer Name',
                licenseType: 'Editorial-Commissioned',
                provenanceSource: `IDEMO ${countryName} Curated Photography`,
                acquisitionMethod: 'commissioned',
                altTextEn: `${item.title} detail view`,
              },
            ],
          }
        : {}),
    })),
  };
}

/**
 * Revokes all object URLs generated during a ZIP inspection session to prevent memory leaks.
 */
export function revokeBulkMediaInspectionUrls(
  inspection: BulkMediaZipInspectionResult | null | undefined
): void {
  if (!inspection || typeof URL === 'undefined' || typeof URL.revokeObjectURL !== 'function') {
    return;
  }
  for (const bundle of inspection.bundles) {
    if (bundle.hero?.previewUrl) {
      try {
        URL.revokeObjectURL(bundle.hero.previewUrl);
      } catch {
        // ignore
      }
    }
    for (const g of bundle.gallery) {
      if (g.previewUrl) {
        try {
          URL.revokeObjectURL(g.previewUrl);
        } catch {
          // ignore
        }
      }
    }
  }
}

interface FlattenedManifestRow {
  recommendationId: string;
  role: BulkMediaRole;
  sortOrder: number;
  file: string;
  attributionText: string;
  creatorName: string;
  licenseType: string;
  provenanceSource: string;
  acquisitionMethod: string;
  sourceUrl: string;
  altTextEn: string;
  itemCountryCode: string;
}

function extractManifestFieldStrings(item: MediaManifestRawItem) {
  const file = String(
    item.file ??
      item.filename ??
      item.webp_path ??
      item.webpPath ??
      item.webp_file ??
      item.image_file ??
      item.path ??
      item.filePath ??
      item.file_path ??
      ''
  ).trim();
  const attributionText = String(
    item.attributionText ?? item.attribution_text ?? item.attribution ?? item.credit ?? ''
  ).trim();
  const creatorName = String(
    item.creatorName ?? item.creator_name ?? item.creator ?? item.photographerCredit ?? item.photographer ?? ''
  ).trim();
  const licenseType = String(
    item.licenseType ??
      item.license_type ??
      item.licenceType ??
      item.licence_type ??
      item.license ??
      item.licence ??
      item.usageRights ??
      item.usage_rights ??
      ''
  ).trim();
  const provenanceSource = String(
    item.provenanceSource ?? item.provenance_source ?? item.provenance ?? item.source ?? ''
  ).trim();
  const acquisitionMethod = String(
    item.acquisitionMethod ?? item.acquisition_method ?? 'curated_bulk_zip'
  ).trim();
  const sourceUrl = String(item.sourceUrl ?? item.source_url ?? '').trim();
  const altTextEn = String(
    item.altTextEn ?? item.alt_text_en ?? item.altText ?? item.alt_text ?? ''
  ).trim();
  const itemCountryCode = String(item.countryCode ?? item.country_code ?? '').trim().toUpperCase();
  return {
    file,
    attributionText,
    creatorName,
    licenseType,
    provenanceSource,
    acquisitionMethod,
    sourceUrl,
    altTextEn,
    itemCountryCode,
  };
}

function flattenManifestEntries(rawItems: unknown[]): FlattenedManifestRow[] {
  const rows: FlattenedManifestRow[] = [];

  for (const raw of rawItems) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const item = raw as MediaManifestRawItem;
    const recId = String(
      item.recommendationId ??
        item.recommendation_id ??
        item.sourceId ??
        item.source_id ??
        item.key ??
        item.id ??
        ''
    ).trim();
    const baseFields = extractManifestFieldStrings(item);

    // Support nested `{ hero: { file, attribution, ... }, gallery: [...] }` shape (Spain ROOTS manifest)
    if (item.hero && typeof item.hero === 'object' && !Array.isArray(item.hero)) {
      const h = extractManifestFieldStrings(item.hero as MediaManifestRawItem);
      rows.push({
        recommendationId: recId,
        role: 'hero',
        sortOrder: 0,
        file: h.file || baseFields.file,
        attributionText: h.attributionText || baseFields.attributionText,
        creatorName: h.creatorName || baseFields.creatorName,
        licenseType: h.licenseType || baseFields.licenseType,
        provenanceSource: h.provenanceSource || baseFields.provenanceSource,
        acquisitionMethod: h.acquisitionMethod || baseFields.acquisitionMethod,
        sourceUrl: h.sourceUrl || baseFields.sourceUrl,
        altTextEn: h.altTextEn || baseFields.altTextEn,
        itemCountryCode: h.itemCountryCode || baseFields.itemCountryCode,
      });
    } else {
      const rawRole = String(item.role || 'hero').trim().toLowerCase();
      const role: BulkMediaRole = rawRole === 'gallery' ? 'gallery' : 'hero';
      const sortOrder =
        Number(item.sortOrder ?? item.sort_order ?? (role === 'hero' ? 0 : 1)) ||
        (role === 'hero' ? 0 : 1);

      if (baseFields.file || recId) {
        rows.push({
          recommendationId: recId,
          role,
          sortOrder,
          file: baseFields.file,
          attributionText: baseFields.attributionText,
          creatorName: baseFields.creatorName,
          licenseType: baseFields.licenseType,
          provenanceSource: baseFields.provenanceSource,
          acquisitionMethod: baseFields.acquisitionMethod,
          sourceUrl: baseFields.sourceUrl,
          altTextEn: baseFields.altTextEn,
          itemCountryCode: baseFields.itemCountryCode,
        });
      }
    }

    // Support optional nested `gallery: [...]` inside a hero or recommendation entry
    if (Array.isArray(item.gallery)) {
      item.gallery.forEach((rawGal, gIdx) => {
        if (!rawGal || typeof rawGal !== 'object' || Array.isArray(rawGal)) return;
        const gRaw = rawGal as MediaManifestRawItem;
        const g = extractManifestFieldStrings(gRaw);
        if (!g.file) return;
        rows.push({
          recommendationId: recId,
          role: 'gallery',
          sortOrder: Number(gRaw.sortOrder ?? gRaw.sort_order ?? gIdx + 1) || gIdx + 1,
          file: g.file,
          attributionText: g.attributionText || baseFields.attributionText,
          creatorName: g.creatorName || baseFields.creatorName,
          licenseType: g.licenseType || baseFields.licenseType,
          provenanceSource: g.provenanceSource || baseFields.provenanceSource,
          acquisitionMethod: g.acquisitionMethod || baseFields.acquisitionMethod,
          sourceUrl: g.sourceUrl || baseFields.sourceUrl,
          altTextEn: g.altTextEn,
          itemCountryCode: g.itemCountryCode || baseFields.itemCountryCode,
        });
      });
    }
  }

  return rows;
}

function createPreviewUrlSafe(bytes: Uint8Array): string {
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function' || typeof Blob === 'undefined') {
    return '';
  }
  try {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    return URL.createObjectURL(new Blob([copy.buffer], { type: 'image/webp' }));
  } catch {
    return '';
  }
}

/**
 * Inspects a country-specific ZIP archive containing WebP images and `media_manifest.json`.
 * Pure read-only local parsing & matching — performs ZERO uploads and ZERO database writes.
 */
export async function inspectCountryMediaZip(params: {
  archiveBytes: Uint8Array;
  archiveName: string;
  targetCountryCode: string;
  countrySnapshots: Map<string, PersistedRecMediaSnapshot>;
}): Promise<BulkMediaZipInspectionResult> {
  const targetCc = String(params.targetCountryCode || '').trim().toUpperCase();
  const archiveName = String(params.archiveName || 'country_media.zip').trim();

  const makeFatal = (fatalError: string, manifestCc = ''): BulkMediaZipInspectionResult => ({
    ok: false,
    fatalError,
    archiveName,
    manifestCountryCode: manifestCc,
    targetCountryCode: targetCc,
    manifestSchemaVersion: '',
    totalWebpFilesInZip: 0,
    manifestEntriesCount: 0,
    bundles: [],
    unmatchedRecommendations: [],
    issues: [{ severity: 'error', code: 'FATAL_ARCHIVE_ERROR', message: fatalError }],
    unlistedZipFiles: [],
    eligibleCount: 0,
    protectedCount: 0,
    blockedCount: 0,
  });

  if (!params.archiveBytes || params.archiveBytes.byteLength === 0) {
    return makeFatal('The selected ZIP archive is empty.');
  }
  if (params.archiveBytes.byteLength > BULK_MEDIA_MAX_ZIP_BYTES) {
    return makeFatal(
      `ZIP archive exceeds the ${Math.round(BULK_MEDIA_MAX_ZIP_BYTES / (1024 * 1024))} MB safety limit.`
    );
  }

  let unzipped: Record<string, Uint8Array>;
  try {
    unzipped = unzipSync(params.archiveBytes);
  } catch {
    return makeFatal('Could not extract ZIP archive. Please upload a valid .zip file containing WebP images and media_manifest.json.');
  }

  const rawPaths = Object.keys(unzipped);
  if (rawPaths.length > BULK_MEDIA_MAX_ENTRIES) {
    return makeFatal(`ZIP archive contains ${rawPaths.length} entries, exceeding the ${BULK_MEDIA_MAX_ENTRIES} entry safety limit.`);
  }

  // Normalize entries, enforce path-traversal and zip-bomb caps
  const filesByNormPath = new Map<string, Uint8Array>();
  const filesByBasename = new Map<string, string[]>();
  let totalUncompressed = 0;
  let manifestPath: string | null = null;
  let totalWebpFilesInZip = 0;

  for (const rawPath of rawPaths) {
    if (isIgnorableArchiveEntry(rawPath)) continue;
    const norm = normalizeZipPath(rawPath);
    if (!norm) {
      return makeFatal(`Unsafe path detected inside ZIP archive: "${rawPath}".`);
    }
    const bytes = unzipped[rawPath];
    totalUncompressed += bytes.byteLength;
    if (totalUncompressed > BULK_MEDIA_MAX_TOTAL_UNCOMPRESSED_BYTES) {
      return makeFatal('ZIP uncompressed content exceeds the 250 MB safety limit.');
    }

    filesByNormPath.set(norm.toLowerCase(), bytes);
    const basename = norm.split('/').pop()!.toLowerCase();
    const list = filesByBasename.get(basename) || [];
    list.push(norm);
    filesByBasename.set(basename, list);

    if (basename === 'media_manifest.json' && !manifestPath) {
      manifestPath = norm;
    }
    if (basename.endsWith('.webp')) {
      totalWebpFilesInZip += 1;
    }
  }

  if (!manifestPath) {
    return makeFatal(
      'Missing media_manifest.json inside the ZIP archive. Every bulk media archive must include media_manifest.json with attribution, license, and provenance metadata.'
    );
  }

  let manifestObj: Record<string, unknown>;
  try {
    const manifestBytes = filesByNormPath.get(manifestPath.toLowerCase())!;
    const manifestText = new TextDecoder('utf-8').decode(manifestBytes);
    manifestObj = JSON.parse(manifestText);
    if (!manifestObj || typeof manifestObj !== 'object' || Array.isArray(manifestObj)) {
      return makeFatal('media_manifest.json must be a JSON object.');
    }
  } catch {
    return makeFatal('media_manifest.json contains invalid JSON syntax.');
  }

  const manifestSchemaVersion = String(
    manifestObj.schemaVersion ?? manifestObj.schema_version ?? 'IDEMO-media-manifest-v1'
  ).trim();
  const manifestCountryCode = String(
    manifestObj.countryCode ?? manifestObj.country_code ?? ''
  ).trim().toUpperCase();

  if (!manifestCountryCode) {
    return makeFatal('media_manifest.json is missing required "countryCode".');
  }
  if (manifestCountryCode !== targetCc) {
    return makeFatal(
      `Cross-country mismatch: media_manifest.json is for "${manifestCountryCode}", but the active Studio country is "${targetCc}". Switch countries or upload the ${targetCc} archive.`,
      manifestCountryCode
    );
  }

  const rawItems = Array.isArray(manifestObj.items)
    ? manifestObj.items
    : Array.isArray(manifestObj.media)
      ? manifestObj.media
      : Array.isArray(manifestObj.photos)
        ? manifestObj.photos
        : null;

  if (!rawItems || rawItems.length === 0) {
    return makeFatal('media_manifest.json does not contain any entries in "items".', manifestCountryCode);
  }

  const flattened = flattenManifestEntries(rawItems);
  const issues: BulkMediaIssue[] = [];
  const referencedZipPathsLower = new Set<string>();

  // Track existing SHA-256 hashes already persisted on approved country recommendations
  const persistedShaToRecId = new Map<string, string>();
  for (const snap of params.countrySnapshots.values()) {
    if (snap.existingSha256) {
      persistedShaToRecId.set(snap.existingSha256.toLowerCase(), snap.sourceId);
    }
  }

  // Track duplicates across the ZIP (by normalized zipPath and by SHA-256)
  const zipPathOwners = new Map<string, Set<string>>();
  const shaOwners = new Map<string, Set<string>>();

  // Temporary map of bundles keyed by uppercase recommendationId
  const bundlesMap = new Map<string, BulkMediaRecommendationBundle>();

  const ensureBundle = (recIdRaw: string): BulkMediaRecommendationBundle => {
    const key = recIdRaw.toUpperCase();
    const existing = bundlesMap.get(key);
    if (existing) return existing;
    const snap = params.countrySnapshots.get(key);
    const bundle: BulkMediaRecommendationBundle = {
      recommendationId: snap?.sourceId || recIdRaw,
      title: snap?.title || recIdRaw,
      location: snap?.location || targetCc,
      mandatoryRoots: Boolean(snap?.mandatoryRoots),
      existingImageUrl: snap?.imageUrl || '',
      alreadyApproved: Boolean(snap?.alreadyApproved),
      existingApprover: snap?.existingApprover,
      existingApprovedAt: snap?.existingApprovedAt,
      status: snap?.alreadyApproved ? 'already_approved_protected' : 'ready_for_review',
      hero: null,
      gallery: [],
      blockers: [],
      warnings: [],
    };
    bundlesMap.set(key, bundle);
    return bundle;
  };

  // Pre-pass: resolve files, validate WebP binary & metadata, compute SHA-256
  for (let i = 0; i < flattened.length; i += 1) {
    const row = flattened[i];
    if (!row.recommendationId) {
      issues.push({
        severity: 'error',
        code: 'MISSING_RECOMMENDATION_ID',
        file: row.file,
        message: `Manifest entry #${i + 1} (${row.file || 'unnamed'}) is missing recommendationId.`,
      });
      continue;
    }

    const bundle = ensureBundle(row.recommendationId);
    const snap = params.countrySnapshots.get(row.recommendationId.toUpperCase());

    // Cross-country guard on item countryCode or foreign recommendation prefix
    if (row.itemCountryCode && row.itemCountryCode !== targetCc) {
      const msg = `Cross-country item mismatch: "${row.recommendationId}" declares countryCode "${row.itemCountryCode}" instead of "${targetCc}".`;
      bundle.blockers.push(msg);
      issues.push({ severity: 'error', code: 'CROSS_COUNTRY_ITEM', recommendationId: bundle.recommendationId, file: row.file, message: msg });
      continue;
    }

    const foreignPrefix = detectForeignPrefixFromRecId(row.recommendationId, targetCc);
    if (foreignPrefix) {
      const msg = `Cross-country recommendation ID "${row.recommendationId}" belongs to "${foreignPrefix}", not "${targetCc}".`;
      bundle.blockers.push(msg);
      issues.push({ severity: 'error', code: 'CROSS_COUNTRY_REC_ID', recommendationId: bundle.recommendationId, file: row.file, message: msg });
      continue;
    }

    if (!snap) {
      const msg = `No recommendation "${row.recommendationId}" exists in ${targetCc}. Import the recommendation draft before attaching photos.`;
      bundle.blockers.push(msg);
      issues.push({ severity: 'error', code: 'UNKNOWN_RECOMMENDATION_ID', recommendationId: bundle.recommendationId, file: row.file, message: msg });
      continue;
    }

    // Resolve file in ZIP (exact normalized path or unambiguous basename match)
    const normWanted = normalizeZipPath(row.file);
    let resolvedZipPath: string | null = null;
    if (normWanted && filesByNormPath.has(normWanted.toLowerCase())) {
      resolvedZipPath = normWanted;
    } else if (normWanted) {
      const baseMatches = filesByBasename.get(normWanted.split('/').pop()!.toLowerCase()) || [];
      if (baseMatches.length === 1) {
        resolvedZipPath = baseMatches[0];
      }
    }

    if (!resolvedZipPath) {
      const msg = `Referenced file "${row.file}" was not found inside the ZIP archive.`;
      bundle.blockers.push(msg);
      issues.push({ severity: 'error', code: 'MISSING_ZIP_FILE', recommendationId: bundle.recommendationId, file: row.file, message: msg });
      continue;
    }

    referencedZipPathsLower.add(resolvedZipPath.toLowerCase());
    const bytes = filesByNormPath.get(resolvedZipPath.toLowerCase())!;
    const assetErrors: string[] = [];

    // WebP extension + binary header validation
    if (!resolvedZipPath.toLowerCase().endsWith('.webp')) {
      assetErrors.push(`File "${resolvedZipPath}" is not a .webp photograph.`);
    }
    if (!isValidWebpBinary(bytes)) {
      assetErrors.push(`File "${resolvedZipPath}" failed WebP binary signature verification (not a valid WebP image).`);
    }
    if (bytes.byteLength > BULK_MEDIA_MAX_FILE_BYTES) {
      assetErrors.push(
        `File "${resolvedZipPath}" is ${(bytes.byteLength / (1024 * 1024)).toFixed(2)} MB (maximum allowed is 5.00 MB).`
      );
    }
    if (FORBIDDEN_PLACEHOLDER_PATTERN.test(resolvedZipPath) || FORBIDDEN_PLACEHOLDER_PATTERN.test(row.sourceUrl)) {
      assetErrors.push(`Placeholder or generic stock imagery is not permitted ("${resolvedZipPath}").`);
    }

    // Attribution, Licensing & Provenance validation (never fabricated!)
    if (!row.attributionText) {
      assetErrors.push(`Missing attributionText in media_manifest.json for "${resolvedZipPath}".`);
    }
    if (!row.licenseType) {
      assetErrors.push(`Missing licenseType in media_manifest.json for "${resolvedZipPath}".`);
    }
    if (!row.provenanceSource) {
      assetErrors.push(`Missing provenanceSource in media_manifest.json for "${resolvedZipPath}".`);
    }

    const sha256 = await computeSha256Hex(bytes);

    // Track file path & SHA-256 ownership for duplicate detection
    const pKey = resolvedZipPath.toLowerCase();
    if (!zipPathOwners.has(pKey)) zipPathOwners.set(pKey, new Set());
    zipPathOwners.get(pKey)!.add(bundle.recommendationId);

    if (!shaOwners.has(sha256)) shaOwners.set(sha256, new Set());
    shaOwners.get(sha256)!.add(bundle.recommendationId);

    // Check against already-persisted SHA-256 on another recommendation
    const persistedOwner = persistedShaToRecId.get(sha256);
    if (persistedOwner && persistedOwner.toUpperCase() !== bundle.recommendationId.toUpperCase()) {
      assetErrors.push(
        `Duplicate image content: this photograph is already approved on recommendation "${persistedOwner}".`
      );
    }

    const parsedAsset: ParsedMediaAssetItem = {
      id: `${bundle.recommendationId}:${row.role}:${i}`,
      recommendationId: bundle.recommendationId,
      role: row.role,
      sortOrder: row.sortOrder,
      zipPath: resolvedZipPath,
      filename: resolvedZipPath.split('/').pop() || resolvedZipPath,
      bytes,
      byteSize: bytes.byteLength,
      sha256,
      previewUrl: isValidWebpBinary(bytes) ? createPreviewUrlSafe(bytes) : '',
      attributionText: row.attributionText,
      creatorName: row.creatorName,
      licenseType: row.licenseType,
      provenanceSource: row.provenanceSource,
      acquisitionMethod: row.acquisitionMethod,
      sourceUrl: row.sourceUrl,
      altTextEn: row.altTextEn || `${bundle.title} (${targetCc})`,
      errors: assetErrors,
    };

    if (row.role === 'hero') {
      if (bundle.hero) {
        const msg = `Multiple hero photographs declared for "${bundle.recommendationId}" (${bundle.hero.filename} and ${parsedAsset.filename}). Only one hero photograph is allowed per recommendation.`;
        bundle.blockers.push(msg);
        issues.push({ severity: 'error', code: 'DUPLICATE_HERO_ENTRY', recommendationId: bundle.recommendationId, file: parsedAsset.filename, message: msg });
      } else {
        bundle.hero = parsedAsset;
      }
    } else {
      bundle.gallery.push(parsedAsset);
    }

    for (const err of assetErrors) {
      bundle.blockers.push(err);
      issues.push({ severity: 'error', code: 'ASSET_VALIDATION_ERROR', recommendationId: bundle.recommendationId, file: parsedAsset.filename, message: err });
    }
  }

  // Post-pass: detect cross-recommendation & intra-bundle duplicate images (by filename & SHA-256)
  for (const bundle of bundlesMap.values()) {
    bundle.gallery.sort((a, b) => a.sortOrder - b.sortOrder);

    const assetsInBundle: ParsedMediaAssetItem[] = [
      ...(bundle.hero ? [bundle.hero] : []),
      ...bundle.gallery,
    ];
    const localShas = new Set<string>();

    for (const asset of assetsInBundle) {
      // Same image reused inside same recommendation (hero + gallery or duplicate gallery)
      if (localShas.has(asset.sha256)) {
        const msg = `Duplicate photograph inside "${bundle.recommendationId}" (${asset.filename} has identical image content to another photo in the same recommendation).`;
        bundle.blockers.push(msg);
        issues.push({ severity: 'error', code: 'DUPLICATE_IN_RECOMMENDATION', recommendationId: bundle.recommendationId, file: asset.filename, message: msg });
      }
      localShas.add(asset.sha256);

      // Same file or identical image bytes reused across multiple recommendations
      const ownersBySha = shaOwners.get(asset.sha256);
      if (ownersBySha && ownersBySha.size > 1) {
        const others = Array.from(ownersBySha).filter((id) => id !== bundle.recommendationId);
        const msg = `Duplicate photograph detected: "${asset.filename}" is identical to media assigned to ${others.join(', ')}. Every recommendation must have a distinct photograph.`;
        if (!bundle.blockers.includes(msg)) {
          bundle.blockers.push(msg);
          issues.push({ severity: 'error', code: 'DUPLICATE_ACROSS_RECOMMENDATIONS', recommendationId: bundle.recommendationId, file: asset.filename, message: msg });
        }
      }
    }

    if (!bundle.hero && bundle.gallery.length > 0 && !bundle.alreadyApproved) {
      const msg = `"${bundle.recommendationId}" has ${bundle.gallery.length} gallery photograph(s) but no hero photograph declared.`;
      bundle.blockers.push(msg);
      issues.push({ severity: 'error', code: 'MISSING_HERO_IN_BUNDLE', recommendationId: bundle.recommendationId, message: msg });
    }

    if (bundle.alreadyApproved) {
      bundle.status = 'already_approved_protected';
      bundle.warnings.push(
        `Already human-approved${bundle.existingApprover ? ` by ${bundle.existingApprover}` : ''}. Protected from automatic replacement (Principle 40).`
      );
    } else if (bundle.blockers.length > 0 || !bundle.hero) {
      bundle.status = 'blocked';
    } else {
      bundle.status = 'ready_for_review';
    }
  }

  // Flag unlisted WebP files present in the ZIP but omitted from media_manifest.json
  const unlistedZipFiles: string[] = [];
  for (const [normLower] of filesByNormPath.entries()) {
    if (normLower.endsWith('.webp') && !referencedZipPathsLower.has(normLower)) {
      unlistedZipFiles.push(normLower);
      issues.push({
        severity: 'warning',
        code: 'UNLISTED_WEBP_FILE',
        file: normLower,
        message: `"${normLower}" is in the ZIP archive but omitted from media_manifest.json (skipped — attribution and license are required).`,
      });
    }
  }

  // Build explicit list of unmatched recommendations that remain pending
  const unmatchedRecommendations: UnmatchedPendingRecommendation[] = [];
  for (const snap of params.countrySnapshots.values()) {
    if (!bundlesMap.has(snap.sourceId.toUpperCase())) {
      unmatchedRecommendations.push({
        recommendationId: snap.sourceId,
        title: snap.title,
        mandatoryRoots: snap.mandatoryRoots,
        alreadyApproved: snap.alreadyApproved,
        issueSummary: snap.alreadyApproved
          ? 'Already has approved hero photograph'
          : 'Not included in this ZIP — remains pending hero photograph',
      });
    }
  }

  // Sort bundles: Roots first, then ready -> protected -> blocked, then ID
  const statusWeight: Record<BulkMediaMatchStatus, number> = {
    ready_for_review: 0,
    already_approved_protected: 1,
    blocked: 2,
  };
  const bundles = Array.from(bundlesMap.values()).sort((a, b) => {
    if (statusWeight[a.status] !== statusWeight[b.status]) {
      return statusWeight[a.status] - statusWeight[b.status];
    }
    if (a.mandatoryRoots !== b.mandatoryRoots) {
      return a.mandatoryRoots ? -1 : 1;
    }
    return a.recommendationId.localeCompare(b.recommendationId);
  });

  unmatchedRecommendations.sort((a, b) => {
    if (a.alreadyApproved !== b.alreadyApproved) return a.alreadyApproved ? 1 : -1;
    if (a.mandatoryRoots !== b.mandatoryRoots) return a.mandatoryRoots ? -1 : 1;
    return a.recommendationId.localeCompare(b.recommendationId);
  });

  const eligibleCount = bundles.filter((b) => b.status === 'ready_for_review').length;
  const protectedCount = bundles.filter((b) => b.status === 'already_approved_protected').length;
  const blockedCount = bundles.filter((b) => b.status === 'blocked').length;

  return {
    ok: true,
    archiveName,
    manifestCountryCode,
    targetCountryCode: targetCc,
    manifestSchemaVersion,
    totalWebpFilesInZip,
    manifestEntriesCount: flattened.length,
    bundles,
    unmatchedRecommendations,
    issues,
    unlistedZipFiles,
    eligibleCount,
    protectedCount,
    blockedCount,
  };
}

/**
 * Uploads one explicitly human-approved recommendation's hero (+ optional gallery)
 * WebP files into existing Supabase Storage (`recommendation-media`) and commits
 * the authoritative association via `idemo_apply_recommendation_media_approval_secure`.
 *
 * Principle 40: NEVER auto-replaces already-approved media (`p_allow_replace_approved: false`).
 */
export async function commitApprovedRecommendationMediaViaSupabase(params: {
  supabase: any;
  countryCode: string;
  bundle: BulkMediaRecommendationBundle;
  approvingHuman: string;
}): Promise<CommitRecommendationMediaResult> {
  const { supabase, bundle } = params;
  const cc = String(params.countryCode || '').trim().toUpperCase();
  const approver = String(params.approvingHuman || '').trim() || 'Super Admin';

  if (bundle.alreadyApproved || bundle.status === 'already_approved_protected') {
    return {
      recommendationId: bundle.recommendationId,
      success: false,
      skippedProtected: true,
      errorCode: 'APPROVED_MEDIA_PROTECTED',
      errorMessage: 'Already human-approved — skipped to prevent automatic replacement.',
    };
  }

  if (bundle.status !== 'ready_for_review' || !bundle.hero) {
    return {
      recommendationId: bundle.recommendationId,
      success: false,
      errorCode: 'BUNDLE_NOT_ELIGIBLE',
      errorMessage: bundle.blockers[0] || 'Recommendation media bundle has unresolved validation errors.',
    };
  }

  if (!supabase || !supabase.storage || typeof supabase.rpc !== 'function') {
    return {
      recommendationId: bundle.recommendationId,
      success: false,
      backendPending: true,
      errorCode: 'SUPABASE_UNAVAILABLE',
      errorMessage: 'Supabase Storage and database RPC client are not configured in this session.',
    };
  }

  const uploadWebpToExistingBucket = async (
    objectPath: string,
    bytes: Uint8Array
  ): Promise<{ ok: boolean; error?: string }> => {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const blob = new Blob([copy.buffer], { type: 'image/webp' });
    const { error } = await supabase.storage
      .from(BULK_MEDIA_STORAGE_BUCKET)
      .upload(objectPath, blob, {
        contentType: 'image/webp',
        cacheControl: '31536000',
        upsert: false,
      });

    if (!error) return { ok: true };
    const msg = String(error.message || error);
    // Idempotent retry safety: deterministic SHA-256 filename already stored in bucket
    if (/already exists|duplicate|409/i.test(msg)) {
      return { ok: true };
    }
    return { ok: false, error: msg };
  };

  // 1. Upload Hero WebP to existing `recommendation-media` bucket
  const heroDest = buildCountryMediaStoragePath(
    cc,
    bundle.recommendationId,
    'hero',
    bundle.hero.sha256
  );
  const heroUpload = await uploadWebpToExistingBucket(heroDest.objectPath, bundle.hero.bytes);
  if (!heroUpload.ok) {
    return {
      recommendationId: bundle.recommendationId,
      success: false,
      errorCode: 'STORAGE_UPLOAD_FAILED',
      errorMessage: `Hero upload failed: ${heroUpload.error}`,
    };
  }

  // 2. Upload Optional Gallery WebPs to existing `recommendation-media` bucket
  const galleryPayload: Array<Record<string, unknown>> = [];
  for (let i = 0; i < bundle.gallery.length; i += 1) {
    const gal = bundle.gallery[i];
    const galDest = buildCountryMediaStoragePath(
      cc,
      bundle.recommendationId,
      'gallery',
      gal.sha256,
      gal.sortOrder || i + 1
    );
    const galUpload = await uploadWebpToExistingBucket(galDest.objectPath, gal.bytes);
    if (!galUpload.ok) {
      return {
        recommendationId: bundle.recommendationId,
        success: false,
        errorCode: 'GALLERY_UPLOAD_FAILED',
        errorMessage: `Gallery photo #${i + 1} (${gal.filename}) upload failed: ${galUpload.error}`,
      };
    }
    galleryPayload.push({
      storageRef: galDest.storageRef,
      sortOrder: gal.sortOrder || i + 1,
      licenseType: gal.licenseType,
      provenanceSource: gal.provenanceSource,
      attributionText: gal.attributionText,
      creatorName: gal.creatorName,
      acquisitionMethod: gal.acquisitionMethod,
      sourceUrl: gal.sourceUrl,
      altTextEn: gal.altTextEn,
      sourceFilename: gal.filename,
      sha256: gal.sha256,
    });
  }

  // 3. Stage uploaded private WebP assets into existing `public.recommendation_media_assets`
  const stageAsset = async (
    mediaRole: 'hero' | 'gallery',
    objectPath: string,
    sortOrder: number,
    asset: ParsedMediaAssetItem
  ) => {
    try {
      await supabase.rpc('idemo_stage_country_media_asset_secure', {
        p_country_code: cc,
        p_source_id: bundle.recommendationId,
        p_media_role: mediaRole,
        p_storage_object_path: objectPath,
        p_sha256: asset.sha256,
        p_byte_size: asset.byteSize,
        p_metadata: {
          licenseType: asset.licenseType,
          provenanceSource: asset.provenanceSource,
          attributionText: asset.attributionText,
          creatorName: asset.creatorName,
          acquisitionMethod: asset.acquisitionMethod,
          sourceUrl: asset.sourceUrl,
          altTextEn: asset.altTextEn,
          sourceFilename: asset.filename,
        },
        p_gallery_sort_order: sortOrder,
      });
    } catch {
      // Staging is idempotently reinforced by the approval RPC below
    }
  };

  await stageAsset('hero', heroDest.objectPath, 0, bundle.hero);
  for (let i = 0; i < bundle.gallery.length; i += 1) {
    const gal = bundle.gallery[i];
    const galDest = buildCountryMediaStoragePath(
      cc,
      bundle.recommendationId,
      'gallery',
      gal.sha256,
      gal.sortOrder || i + 1
    );
    await stageAsset('gallery', galDest.objectPath, gal.sortOrder || i + 1, gal);
  }

  // 4. Call authoritative server-side Creator-only approval & association RPC
  const rpcPayload = {
    p_country_code: cc,
    p_source_id: bundle.recommendationId,
    p_hero_storage_ref: heroDest.storageRef,
    p_hero_metadata: {
      approvingHuman: approver,
      licenseType: bundle.hero.licenseType,
      provenanceSource: bundle.hero.provenanceSource,
      attributionText: bundle.hero.attributionText,
      creatorName: bundle.hero.creatorName,
      acquisitionMethod: bundle.hero.acquisitionMethod,
      sourceUrl: bundle.hero.sourceUrl,
      altTextEn: bundle.hero.altTextEn,
      sourceFilename: bundle.hero.filename,
      sha256: bundle.hero.sha256,
    },
    p_gallery: galleryPayload,
    p_allow_replace_approved: false,
  };

  let { data, error } = await supabase.rpc(
    'idemo_creator_approve_recommendation_media_secure',
    rpcPayload
  );

  // Backward-compatible fallback if only alias exists
  if (error && isMissingBackendFunctionError(error)) {
    const fallbackRes = await supabase.rpc(
      'idemo_apply_recommendation_media_approval_secure',
      rpcPayload
    );
    data = fallbackRes.data;
    error = fallbackRes.error;
  }

  if (error) {
    const missing = isMissingBackendFunctionError(error);
    return {
      recommendationId: bundle.recommendationId,
      success: false,
      backendPending: missing,
      errorCode: missing ? 'BULK_MEDIA_RPC_NOT_DEPLOYED' : 'RPC_ERROR',
      errorMessage: missing
        ? 'Consolidated Country Onboarding database migration (20261226070000) is not yet deployed on this environment.'
        : String(error.message || 'Database approval failed.'),
    };
  }

  if (!data?.success) {
    const errCode = String(data?.error || 'APPROVAL_REJECTED');
    let errMsg = String(data?.message || data?.error || 'Server rejected media approval.');
    if (
      errCode === 'FORBIDDEN_MEDIA_APPROVAL_AUTHORITY_REQUIRED' ||
      errCode === 'FORBIDDEN_CREATOR_ONLY' ||
      errCode === 'FORBIDDEN_COUNTRY_ADMIN_REQUIRED'
    ) {
      errMsg =
        'Country media approval authority required: only the verified Global Creator or this country’s assigned Country Super Admin may approve photography (Principle 40).';
    } else if (errCode === 'INVALID_OR_FOREIGN_STORAGE_PATH') {
      errMsg =
        'Blocked by country isolation: media storage path must belong exclusively to this country.';
    }
    return {
      recommendationId: bundle.recommendationId,
      success: false,
      skippedProtected: errCode === 'APPROVED_MEDIA_PROTECTED',
      errorCode: errCode,
      errorMessage: errMsg,
    };
  }

  // Synchronize client-side session SSOT cache (Principle 40)
  try {
    approveMediaChangeSecure({
      recommendationId: bundle.recommendationId,
      currentImage: bundle.existingImageUrl || '',
      proposedImage: heroDest.storageRef,
      canonicalMediaRef: heroDest.storageRef,
      approvingHuman: approver,
      approvalTimestamp: String(data?.approval_timestamp || new Date().toISOString()),
      reasonForChange: `Bulk Premium Media Import (${bundle.hero.licenseType} · ${bundle.hero.provenanceSource})`,
    });
  } catch {
    // Non-fatal: Supabase DB is already authoritative SSOT
  }

  const rawScope = String(data?.approver_authority_scope || '').trim().toLowerCase();
  const approverAuthorityScope: 'creator' | 'country_super_admin' | undefined =
    rawScope === 'creator' || rawScope === 'country_super_admin' ? rawScope : undefined;

  return {
    recommendationId: bundle.recommendationId,
    success: true,
    heroStorageRef: heroDest.storageRef,
    galleryCount: galleryPayload.length,
    approverAuthorityScope,
  };
}

/**
 * Helper summarizing local + server photo readiness progress (e.g., 18/30).
 */
export function computeMediaProgressSummary(
  readiness: CountryPersistedReadinessSummary | null,
  snapshots: Map<string, PersistedRecMediaSnapshot>
): {
  approvedCount: number;
  requiredCount: number;
  rootsApprovedCount: number;
  missingCount: number;
  missingItems: Array<{ sourceId: string; title: string; mandatoryRoots: boolean; issueSummary: string }>;
  isServerAuthoritative: boolean;
} {
  if (readiness && readiness.country_exists) {
    return {
      approvedCount: readiness.approved_distinct_media_count,
      requiredCount: readiness.required_approved_media_count || 30,
      rootsApprovedCount: readiness.roots_approved_media_count,
      missingCount: readiness.missing_media_recommendations.length,
      missingItems: readiness.missing_media_recommendations.map((m) => ({
        sourceId: m.source_id,
        title: m.title_en,
        mandatoryRoots: m.mandatory_roots,
        issueSummary: m.issue_summary,
      })),
      isServerAuthoritative: true,
    };
  }

  const all = Array.from(snapshots.values());
  const approved = all.filter((s) => s.alreadyApproved);
  const missing = all.filter((s) => !s.alreadyApproved);
  return {
    approvedCount: approved.length,
    requiredCount: 30,
    rootsApprovedCount: approved.filter((s) => s.mandatoryRoots).length,
    missingCount: missing.length,
    missingItems: missing.map((m) => ({
      sourceId: m.sourceId,
      title: m.title,
      mandatoryRoots: m.mandatoryRoots,
      issueSummary: 'Missing human-approved hero photograph',
    })),
    isServerAuthoritative: false,
  };
}
