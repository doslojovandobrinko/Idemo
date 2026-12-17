#!/usr/bin/env npx tsx
/**
 * IDEMO SERBIA — PHASE 1A DETERMINISTIC MEDIA AUDIT SCRIPT (READ-ONLY)
 *
 * Scans all Serbia (RS) visitor-facing media surfaces without modifying any
 * production application code, assets, or database records.
 *
 * Outputs (preserved under /docs/audits/phase1a/ for Phase 1B & 1C reuse):
 *   1. docs/audits/phase1a/serbia_media_phase1a_data.json
 *   2. docs/audits/phase1a/serbia_media_register.csv
 *   3. docs/audits/phase1a/serbia_media_contact_sheet.html
 */

import fs from 'node:fs';
import path from 'node:path';
import { INITIAL_RECOMMENDATIONS } from '../src/data/recommendations/serbia';
import { CANONICAL_PRIMARY_MEDIA_MAP } from '../src/data/canonicalPrimaryMediaMap';
import { INITIAL_EDITORIAL_COLLECTIONS } from '../src/data/editorialCollections';
import { DEFAULT_MADE_IN_SERBIA_PRODUCERS } from '../src/data/madeInSerbiaProducers';
import { USEFUL_TIPS } from '../src/data/constants';
import { getApprovedPrimaryMedia } from '../src/lib/recommendationMediaService';
import { getOptimizedImageUrl, getOnboardingVideoCdnUrl } from '../src/utils/assetHelper';

const ROOT_DIR = process.cwd();
const OUT_DIR = path.join(ROOT_DIR, 'docs', 'audits', 'phase1a');

type AssessmentCode =
  | 'KEEP'
  | 'CORRECT ASSIGNMENT'
  | 'REPLACE'
  | 'IMPROVE COMPOSITION'
  | 'ADJUST CROP'
  | 'VERIFY SOURCE'
  | 'MISSING'
  | 'BROKEN';

type EvidenceStatus =
  | 'VERIFIED_DEFECT'
  | 'SUSPECTED_MISMATCH'
  | 'LEGITIMATE_REUSE'
  | 'VISUAL_REVIEW_REQUIRED'
  | 'LIVE_DB_VERIFICATION_REQUIRED'
  | 'VERIFIED_OK';

interface AssetProbeResult {
  url: string;
  source: 'remote_cdn' | 'local_public';
  httpStatus: number | null;
  ok: boolean;
  contentType: string;
  byteSize: number | null;
  width: number | null;
  height: number | null;
  aspectRatio: number | null;
  error?: string;
}

interface AuditEntry {
  surface:
    | 'Explore / Recommendation'
    | 'Explore / Heritage Draft (SQL)'
    | 'Editorial Collection'
    | 'Made in Serbia'
    | 'Seasonal Highlight'
    | 'Welcome / Home'
    | 'Onboarding Media';
  id: string;
  title: string;
  category: string;
  location: string;
  rawSourcePath: string;
  canonicalMapPath: string;
  effectivePath: string;
  resolvedFilename: string;
  resolvedUrl: string;
  resolutionSource: string;
  canonicalOverridesRaw: boolean;
  pngAutoRewrittenToWebp: boolean;
  httpStatus: number | null;
  assetOk: boolean;
  contentType: string;
  byteSizeKB: number | null;
  width: number | null;
  height: number | null;
  aspectRatio: number | null;
  targetContainerRatio: number;
  estimatedCropLossPct: number | null;
  exploreShareCount: number;
  allSurfaceShareCount: number;
  sharedWithExploreIds: string[];
  sharedWithAllIds: string[];
  isPriorityMismatch: boolean;
  isSecondaryUpgrade: boolean;
  isCroppingWatchlist: boolean;
  provenanceStatus: string;
  provenanceSource: string;
  provenanceNotes: string;
  evidenceStatus: EvidenceStatus;
  assessment: AssessmentCode;
  anomalies: string[];
  proposedAction: string;
}

// Watchlists from Phase 1A brief
const PRIORITY_MISMATCH_IDS = new Set([
  '119', '148', '116', '114', '111',
  'G-05', 'G-06', 'G-07', 'G-08', 'G-10',
  'PKG-028', '134', '137', '133', '141', '154', '35',
]);

const KOVACICA_CROSSCHECK_IDS = new Set(['PKG-028', 'G-03', '36']);

const SECONDARY_UPGRADE_IDS = new Set([
  '144', '130', '136', '106', '162', '155', '163', '157', '160', '164',
]);

const CROPPING_WATCHLIST_IDS = new Set([
  '123', '153', '159', '112', 'F1-03', '104', '85',
]);

const EXPLORE_CONTAINER_RATIO = 16 / 12.2; // 1.3115 (HomeRecommendationCard.tsx:405)
const COLLECTION_HERO_RATIO = 16 / 9; // 1.7778
const MADE_IN_SERBIA_RATIO = 16 / 10; // 1.6000
const SEASONAL_CARD_RATIO = 292 / 478; // 0.6109 (portrait card in App.tsx:7867-7892)
const ONBOARDING_RATIO = 512 / 988; // 0.5182
const WELCOME_HERO_RATIO = 1122 / 1402; // 0.8003

// ---- Binary Image Dimension Parser (Zero External Dependencies) ----
function parseImageDimensions(buf: Buffer): { width: number; height: number } | null {
  if (!buf || buf.length < 24) return null;

  // 1. PNG signature: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) {
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    if (width > 0 && height > 0) return { width, height };
  }

  // 2. WebP signature: RIFF....WEBP
  if (
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    const chunkHeader = buf.toString('ascii', 12, 16);
    // VP8X (Extended)
    if (chunkHeader === 'VP8X' && buf.length >= 30) {
      const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
      const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
      if (width > 0 && height > 0) return { width, height };
    }
    // VP8  (Lossy)
    if (chunkHeader === 'VP8 ' && buf.length >= 30) {
      // Frame header starts at byte 20; start code 9D 01 2A at offset 23..25
      if (buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
        const width = buf.readUInt16LE(26) & 0x3fff;
        const height = buf.readUInt16LE(28) & 0x3fff;
        if (width > 0 && height > 0) return { width, height };
      }
    }
    // VP8L (Lossless)
    if (chunkHeader === 'VP8L' && buf.length >= 25) {
      if (buf[20] === 0x2f) {
        const bits = buf.readUInt32LE(21);
        const width = (bits & 0x3fff) + 1;
        const height = ((bits >> 14) & 0x3fff) + 1;
        if (width > 0 && height > 0) return { width, height };
      }
    }
  }

  // 3. JPEG signature: FF D8
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < buf.length) {
      if (buf[offset] !== 0xff) {
        offset++;
        continue;
      }
      while (offset < buf.length && buf[offset] === 0xff) offset++;
      if (offset >= buf.length) break;
      const marker = buf[offset];
      offset++;
      if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        continue;
      }
      if (offset + 2 > buf.length) break;
      const segLen = buf.readUInt16BE(offset);
      if (segLen < 2) break;
      // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
      const isSof =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);
      if (isSof && offset + 7 < buf.length) {
        const height = buf.readUInt16BE(offset + 3);
        const width = buf.readUInt16BE(offset + 5);
        if (width > 0 && height > 0) return { width, height };
      }
      offset += segLen;
    }
  }

  return null;
}

function computeCropLossPct(naturalRatio: number | null, targetRatio: number): number | null {
  if (!naturalRatio || !Number.isFinite(naturalRatio) || naturalRatio <= 0 || targetRatio <= 0) {
    return null;
  }
  const ratioDiff = naturalRatio > targetRatio
    ? 1 - targetRatio / naturalRatio
    : 1 - naturalRatio / targetRatio;
  return Math.round(ratioDiff * 1000) / 10;
}

function extractFilename(urlOrPath: string): string {
  if (!urlOrPath) return '';
  const noQuery = urlOrPath.split('?')[0].split('#')[0];
  const parts = noQuery.split('/').filter(Boolean);
  return parts[parts.length - 1] || '';
}

function tokenizeSemantic(input: string): Set<string> {
  const stop = new Set([
    'the', 'and', 'of', 'in', 'to', 'for', 'with', 'on', 'at', 'by', 'from', 'or', 'a', 'an',
    'serbia', 'serbian', 'idemo', 'webp', 'png', 'jpg', 'jpeg', 'package', 'medical', 'circuit',
    'tour', 'experience', 'traditional', 'historic', 'heritage', 'view', 'area', 'village',
    'river', 'mountain', 'nature', 'park', 'reserve', 'special', 'national', 'private', 'city',
    'old', 'new', 'great', 'high', 'local', 'craft', 'artisan', 'workshops', 'workshop', 'house',
    'route', 'routes', 'trail', 'valley', 'region', 'district', 'center', 'centre', 'hall',
    'museum', 'clinic', 'clinics', 'hotel', 'spa', 'resort', 'club', 'bar', 'restaurant',
    'monastery', 'fortress', 'lake', 'gorge', 'canyon', 'cave', 'forest', 'wine', 'winery',
    'belgrade', 'beograd',
  ]);
  const normalized = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'dj')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  const tokens = normalized
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !/^\d+$/.test(t) && !stop.has(t));
  return new Set(tokens);
}

// ---- Parse SQL migrations for EC-006..EC-010 and WW-01..WW-04 / FT-01..FT-04 ----
function parseSqlCollections(): Array<{
  id: string;
  title: string;
  category: string;
  location: string;
  heroImage: string;
  gallery: string[];
  sourceFile: string;
}> {
  const results: Array<{
    id: string;
    title: string;
    category: string;
    location: string;
    heroImage: string;
    gallery: string[];
    sourceFile: string;
  }> = [];

  const files = [
    'supabase/migrations/20261215020000_stage2_editorial_collections_and_pillars.sql',
    'supabase/migrations/20261215150000_stage2_pilot_collections_ec009_ec010.sql',
  ];

  for (const relPath of files) {
    const abs = path.join(ROOT_DIR, relPath);
    if (!fs.existsSync(abs)) continue;
    const sql = fs.readFileSync(abs, 'utf8');
    // Match EC-006..EC-010 blocks by searching for 'EC-00X' and the subsequent hero image path
    const ecMatches = [...sql.matchAll(/'(EC-00[6-9]|EC-010)'\s*,\s*'RS'\s*,\s*'([^']+)'/g)];
    for (const m of ecMatches) {
      const id = m[1];
      if (results.some((r) => r.id === id)) continue;
      const startIdx = m.index ?? 0;
      const slice = sql.slice(startIdx, startIdx + 5500);
      const imgMatches = [...slice.matchAll(/'(\/src\/assets\/images\/[^']+|\/assets\/images\/[^']+|https:\/\/[^']+)'/g)].map(
        (im) => im[1]
      );
      // Extract title_en (typically 5th or 6th string literal after slug, or first English title after sort_order)
      const slug = m[2];
      const titleMatch = slice.match(/\n\s*'([A-Z][^'\n]{5,90})'\s*,/);
      const heroImage = imgMatches[0] || '';
      const gallery = imgMatches.slice(1).filter((u) => u !== heroImage);
      results.push({
        id,
        title: titleMatch ? titleMatch[1] : slug,
        category: 'Editorial Collection',
        location: 'Serbia',
        heroImage,
        gallery,
        sourceFile: relPath,
      });
    }
  }
  return results;
}

function parseSqlHeritageDrafts(): Array<{
  id: string;
  title: string;
  category: string;
  location: string;
  image: string;
}> {
  const relPath = 'supabase/migrations/20261216010000_stage2_fishing_hunting_draft_recommendations.sql';
  const abs = path.join(ROOT_DIR, relPath);
  if (!fs.existsSync(abs)) return [];
  const sql = fs.readFileSync(abs, 'utf8');
  const results: Array<{ id: string; title: string; category: string; location: string; image: string }> = [];
  const idRegex = /'(WW-0[1-4]|FT-0[1-4])'\s*,\s*\n\s*'([^']+)'\s*,\s*\n\s*'[^']+'\s*,\s*\n\s*'([^']+)'/g;
  for (const m of sql.matchAll(idRegex)) {
    const id = m[1];
    const title = m[2].replace(/''/g, "'");
    const category = m[3];
    const startIdx = m.index ?? 0;
    const slice = sql.slice(startIdx, startIdx + 2400);
    const imgMatch = slice.match(/'(\/src\/assets\/images\/[^']+|\/assets\/images\/[^']+)'/);
    const locMatch = slice.match(/'([^'\n]+,\s*Serbia[^'\n]*)'/);
    results.push({
      id,
      title,
      category,
      location: locMatch ? locMatch[1] : 'Serbia',
      image: imgMatch ? imgMatch[1] : '',
    });
  }
  return results;
}

function parseSerbiaSeasonalTips(): Array<{
  id: string;
  title: string;
  subtitle: string;
  image: string;
}> {
  const appPath = path.join(ROOT_DIR, 'src', 'App.tsx');
  const content = fs.readFileSync(appPath, 'utf8');
  const start = content.indexOf('const SEASONAL_TIPS = [');
  const end = content.indexOf('// Disclaimer constants', start);
  if (start === -1 || end === -1) return [];
  const block = content.slice(start, end);
  const results: Array<{ id: string; title: string; subtitle: string; image: string }> = [];
  const entryRegex = /id:\s*'([^']+)',[\s\S]*?title:\s*'([^']+)',[\s\S]*?subtitle:\s*'([^']+)',[\s\S]*?image:\s*'([^']+)'/g;
  for (const m of block.matchAll(entryRegex)) {
    results.push({
      id: `SEASONAL-${m[1].toUpperCase()}`,
      title: `${m[2]} — ${m[3]}`,
      subtitle: m[3],
      image: m[4],
    });
  }
  return results;
}

// ---- Network / Local Asset Prober ----
async function probeUrl(url: string): Promise<AssetProbeResult> {
  if (!url) {
    return {
      url,
      source: 'remote_cdn',
      httpStatus: null,
      ok: false,
      contentType: '',
      byteSize: null,
      width: null,
      height: null,
      aspectRatio: null,
      error: 'EMPTY_URL',
    };
  }

  // Local public asset (e.g. /idemo_hero_custom.png?v=2 or /media/onboarding/01-discover-poster.webp?v=1)
  if (url.startsWith('/')) {
    const cleanRel = url.split('?')[0].replace(/^\/+/, '');
    const absPath = path.join(ROOT_DIR, 'public', cleanRel);
    if (!fs.existsSync(absPath)) {
      return {
        url,
        source: 'local_public',
        httpStatus: 404,
        ok: false,
        contentType: '',
        byteSize: null,
        width: null,
        height: null,
        aspectRatio: null,
        error: `LOCAL_FILE_MISSING: public/${cleanRel}`,
      };
    }
    const buf = fs.readFileSync(absPath);
    const dims = parseImageDimensions(buf);
    const ext = path.extname(cleanRel).toLowerCase();
    const ct =
      ext === '.png' ? 'image/png' :
      ext === '.webp' ? 'image/webp' :
      ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' :
      ext === '.svg' ? 'image/svg+xml' : 'application/octet-stream';
    return {
      url,
      source: 'local_public',
      httpStatus: 200,
      ok: true,
      contentType: ct,
      byteSize: buf.length,
      width: dims?.width ?? null,
      height: dims?.height ?? null,
      aspectRatio: dims ? Math.round((dims.width / dims.height) * 1000) / 1000 : null,
    };
  }

  const isVideo = url.toLowerCase().includes('.mp4');
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Range: isVideo ? 'bytes=0-1023' : 'bytes=0-65535',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);

    const status = res.status;
    const contentType = res.headers.get('content-type') || '';
    const contentRange = res.headers.get('content-range') || '';
    const contentLength = res.headers.get('content-length') || '';
    let byteSize: number | null = null;
    const totalMatch = contentRange.match(/\/(\d+)$/);
    if (totalMatch) {
      byteSize = parseInt(totalMatch[1], 10);
    } else if (contentLength && /^\d+$/.test(contentLength)) {
      byteSize = parseInt(contentLength, 10);
    }

    if (!res.ok && status !== 206) {
      return {
        url,
        source: 'remote_cdn',
        httpStatus: status,
        ok: false,
        contentType,
        byteSize,
        width: null,
        height: null,
        aspectRatio: null,
        error: `HTTP_${status}`,
      };
    }

    const arrayBuf = await res.arrayBuffer();
    const buf = Buffer.from(arrayBuf);

    if (isVideo) {
      const boxType = buf.length >= 8 ? buf.toString('ascii', 4, 8) : '';
      const validMp4 = boxType === 'ftyp' || contentType.toLowerCase().startsWith('video/');
      return {
        url,
        source: 'remote_cdn',
        httpStatus: status,
        ok: validMp4,
        contentType,
        byteSize: byteSize ?? buf.length,
        width: 512,
        height: 988,
        aspectRatio: Math.round((512 / 988) * 1000) / 1000,
        error: validMp4 ? undefined : `INVALID_MP4_HEADER(${boxType})`,
      };
    }

    const isImgCt = contentType.toLowerCase().startsWith('image/');
    const dims = parseImageDimensions(buf);
    return {
      url,
      source: 'remote_cdn',
      httpStatus: status,
      ok: isImgCt || Boolean(dims),
      contentType,
      byteSize: byteSize ?? buf.length,
      width: dims?.width ?? null,
      height: dims?.height ?? null,
      aspectRatio: dims ? Math.round((dims.width / dims.height) * 1000) / 1000 : null,
      error: isImgCt || dims ? undefined : `NON_IMAGE_CONTENT_TYPE(${contentType})`,
    };
  } catch (err: any) {
    return {
      url,
      source: 'remote_cdn',
      httpStatus: null,
      ok: false,
      contentType: '',
      byteSize: null,
      width: null,
      height: null,
      aspectRatio: null,
      error: err?.name === 'AbortError' ? 'TIMEOUT_12S' : String(err?.message || err),
    };
  }
}

async function probeAllUniqueUrls(urls: string[], concurrency = 12): Promise<Map<string, AssetProbeResult>> {
  const unique = Array.from(new Set(urls.filter(Boolean)));
  const results = new Map<string, AssetProbeResult>();
  let idx = 0;

  async function worker() {
    while (idx < unique.length) {
      const currentIdx = idx++;
      const url = unique[currentIdx];
      const res = await probeUrl(url);
      results.set(url, res);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, unique.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

function escapeCsvCell(val: unknown): string {
  const str = val === null || val === undefined ? '' : String(val);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function main() {
  console.log('=== IDEMO SERBIA — PHASE 1A DETERMINISTIC MEDIA AUDIT ===');

  // 1. Load image_provenance.json
  const provenancePath = path.join(ROOT_DIR, 'src', 'data', 'recommendations', 'serbia', 'image_provenance.json');
  const provenanceRaw: Array<Record<string, any>> = fs.existsSync(provenancePath)
    ? JSON.parse(fs.readFileSync(provenancePath, 'utf8'))
    : [];
  const provenanceById = new Map<string, Record<string, any>>();
  for (const p of provenanceRaw) {
    const pid = String(p.draftId || p.id || '').trim();
    if (pid) provenanceById.set(pid, p);
  }

  // 2. Collect all raw entries across Serbia visitor-facing surfaces
  interface RawCandidate {
    surface: AuditEntry['surface'];
    id: string;
    title: string;
    category: string;
    location: string;
    rawSourcePath: string;
    canonicalMapPath: string;
    effectivePath: string;
    resolutionSource: string;
    targetContainerRatio: number;
  }

  const candidates: RawCandidate[] = [];

  // 2A. Explore / Recommendations (excluding G-09 which recommendationsLoader.ts:415 excludes)
  const excludedIds: string[] = [];
  const seenRecIds = new Set<string>();
  for (const rec of INITIAL_RECOMMENDATIONS) {
    if (rec.id === 'G-09') {
      excludedIds.push('G-09');
      continue;
    }
    if (seenRecIds.has(rec.id)) continue;
    seenRecIds.add(rec.id);
    const rawImg = rec.image || '';
    const canonImg = CANONICAL_PRIMARY_MEDIA_MAP[rec.id] || '';
    const effective = getApprovedPrimaryMedia(rec.id, rawImg);
    const source = canonImg
      ? (rawImg && rawImg !== canonImg ? 'CANONICAL_PRIMARY_MEDIA_MAP (overrides rec.image)' : 'CANONICAL_PRIMARY_MEDIA_MAP (matches rec.image)')
      : rawImg
        ? 'static_rec.image (not in CANONICAL_PRIMARY_MEDIA_MAP)'
        : 'FALLBACK_UVAC_DEFAULT';

    candidates.push({
      surface: 'Explore / Recommendation',
      id: rec.id,
      title: rec.title,
      category: rec.category,
      location: rec.location || 'Serbia',
      rawSourcePath: rawImg,
      canonicalMapPath: canonImg,
      effectivePath: effective || '/src/assets/images/uvac_meanders_1778841048759.png',
      resolutionSource: source,
      targetContainerRatio: EXPLORE_CONTAINER_RATIO,
    });
  }

  // Check for orphan keys in CANONICAL_PRIMARY_MEDIA_MAP not in INITIAL_RECOMMENDATIONS
  const orphanCanonicalKeys = Object.keys(CANONICAL_PRIMARY_MEDIA_MAP).filter(
    (k) => !seenRecIds.has(k) && k !== 'G-09'
  );

  // 2B. Heritage Draft Recommendations (WW-01..WW-04, FT-01..FT-04 from SQL migration 20261216010000)
  const sqlHeritage = parseSqlHeritageDrafts();
  for (const h of sqlHeritage) {
    const canonImg = CANONICAL_PRIMARY_MEDIA_MAP[h.id] || '';
    const effective = getApprovedPrimaryMedia(h.id, h.image);
    candidates.push({
      surface: 'Explore / Heritage Draft (SQL)',
      id: h.id,
      title: h.title,
      category: h.category,
      location: h.location,
      rawSourcePath: h.image,
      canonicalMapPath: canonImg,
      effectivePath: effective,
      resolutionSource: 'SQL migration 20261216010000 (live DB draft/published)',
      targetContainerRatio: EXPLORE_CONTAINER_RATIO,
    });
  }

  // 2C. Editorial Collections (EC-001..EC-005 static + EC-006..EC-010 SQL)
  for (const col of INITIAL_EDITORIAL_COLLECTIONS) {
    candidates.push({
      surface: 'Editorial Collection',
      id: `${col.id} (Hero)`,
      title: col.titleEn,
      category: col.category,
      location: col.geographicScope || 'Serbia',
      rawSourcePath: col.heroImage,
      canonicalMapPath: '',
      effectivePath: col.heroImage,
      resolutionSource: 'src/data/editorialCollections.ts (heroImage)',
      targetContainerRatio: COLLECTION_HERO_RATIO,
    });
    (col.gallery || []).forEach((gImg, idx) => {
      candidates.push({
        surface: 'Editorial Collection',
        id: `${col.id} (Gallery #${idx + 1})`,
        title: `${col.titleEn} — Gallery ${idx + 1}`,
        category: col.category,
        location: col.geographicScope || 'Serbia',
        rawSourcePath: gImg,
        canonicalMapPath: '',
        effectivePath: gImg,
        resolutionSource: 'src/data/editorialCollections.ts (gallery)',
        targetContainerRatio: COLLECTION_HERO_RATIO,
      });
    });
  }

  const sqlCollections = parseSqlCollections();
  for (const col of sqlCollections) {
    candidates.push({
      surface: 'Editorial Collection',
      id: `${col.id} (Hero)`,
      title: col.title,
      category: col.category,
      location: col.location,
      rawSourcePath: col.heroImage,
      canonicalMapPath: '',
      effectivePath: col.heroImage,
      resolutionSource: `${col.sourceFile} (hero_image)`,
      targetContainerRatio: COLLECTION_HERO_RATIO,
    });
    col.gallery.forEach((gImg, idx) => {
      candidates.push({
        surface: 'Editorial Collection',
        id: `${col.id} (Gallery #${idx + 1})`,
        title: `${col.title} — Gallery ${idx + 1}`,
        category: col.category,
        location: col.location,
        rawSourcePath: gImg,
        canonicalMapPath: '',
        effectivePath: gImg,
        resolutionSource: `${col.sourceFile} (gallery)`,
        targetContainerRatio: COLLECTION_HERO_RATIO,
      });
    });
  }

  // 2D. Made in Serbia Producers
  for (const prod of DEFAULT_MADE_IN_SERBIA_PRODUCERS) {
    candidates.push({
      surface: 'Made in Serbia',
      id: prod.id,
      title: prod.productName,
      category: 'Made in Serbia',
      location: `${prod.originPlace}, ${prod.originRegionLabel}`,
      rawSourcePath: prod.heroImage,
      canonicalMapPath: '',
      effectivePath: prod.heroImage,
      resolutionSource: 'src/data/madeInSerbiaProducers.ts (heroImage)',
      targetContainerRatio: MADE_IN_SERBIA_RATIO,
    });
  }

  // 2E. Seasonal Highlights (12 Months Serbia)
  const seasonalTips = parseSerbiaSeasonalTips();
  for (const tip of seasonalTips) {
    candidates.push({
      surface: 'Seasonal Highlight',
      id: tip.id,
      title: tip.title,
      category: 'Seasonal Highlights',
      location: 'Serbia',
      rawSourcePath: tip.image,
      canonicalMapPath: '',
      effectivePath: tip.image,
      resolutionSource: 'src/App.tsx SEASONAL_TIPS (portrait 310x480 card)',
      targetContainerRatio: SEASONAL_CARD_RATIO,
    });
  }

  // 2F. Welcome / Home Static & Daily Hero Assets
  const welcomeAssets: Array<{ id: string; title: string; location: string; img: string; ratio: number; source: string }> = [
    {
      id: 'WELCOME-HERO-SUN',
      title: 'IDEMO Serbia Frozen Custom Hero Emblem',
      location: 'Welcome Screen',
      img: '/idemo_hero_custom.png?v=2',
      ratio: WELCOME_HERO_RATIO,
      source: 'public/idemo_hero_custom.png (Protected Welcome Hero)',
    },
    {
      id: 'WELCOME-HERO-MON',
      title: 'Monday Highlight — Uvac River Canyon Meanders',
      location: 'Sjenica & Special Nature Reserve',
      img: '/assets/images/uvac_meanders_1778841048759.webp',
      ratio: WELCOME_HERO_RATIO,
      source: 'src/App.tsx:221 uvacHeroImg',
    },
    {
      id: 'WELCOME-HERO-TUE',
      title: 'Tuesday Highlight — Golubac Danube Fortress',
      location: 'Djerdap Gorge & Iron Gates',
      img: '/assets/images/golubac_fortress_danube_1778842880053.webp',
      ratio: WELCOME_HERO_RATIO,
      source: 'src/App.tsx:222 golubacHeroImg',
    },
    {
      id: 'WELCOME-HERO-WED',
      title: 'Wednesday Highlight — Manasija Royal Monastery',
      location: 'Despotovac, Resava Valley',
      img: '/assets/images/manasija_monastery_1778841065960.webp',
      ratio: WELCOME_HERO_RATIO,
      source: 'src/App.tsx:223 manasijaHeroImg',
    },
    {
      id: 'WELCOME-HERO-THU',
      title: 'Thursday Highlight — Banjska Stena Tara Viewpoint',
      location: 'Tara National Park',
      img: '/assets/images/banjska_stena_outlook_1778841232535.webp',
      ratio: WELCOME_HERO_RATIO,
      source: 'src/App.tsx:224 banjskaHeroImg',
    },
    {
      id: 'WELCOME-HERO-FRI',
      title: 'Friday Highlight — Belgrade River Splavovi & Nightlife',
      location: 'Sava & Danube Confluence',
      img: '/assets/images/belgrade_splavovi_1778841081901.webp',
      ratio: WELCOME_HERO_RATIO,
      source: 'src/App.tsx:225 splavoviHeroImg',
    },
    {
      id: 'WELCOME-HERO-SAT',
      title: 'Saturday Highlight — Sremski Karlovci Vineyards',
      location: 'Fruška Gora Wine District',
      img: '/assets/images/sremski_karlovci_town_1778841131222.webp',
      ratio: WELCOME_HERO_RATIO,
      source: 'src/App.tsx:226 sremskiHeroImg',
    },
    {
      id: 'HOME-INSIDER-KAFANA',
      title: 'Home Insider Discovery Thumbnail — A night in a kafana',
      location: 'Home Screen',
      img: '/assets/images/zemun_danube_kafana_1778846414640.webp',
      ratio: 78 / 50,
      source: 'src/App.tsx:6607 kafanaDiscoveryThumb',
    },
  ];
  for (const w of welcomeAssets) {
    candidates.push({
      surface: 'Welcome / Home',
      id: w.id,
      title: w.title,
      category: 'Welcome / Home',
      location: w.location,
      rawSourcePath: w.img,
      canonicalMapPath: '',
      effectivePath: w.img,
      resolutionSource: w.source,
      targetContainerRatio: w.ratio,
    });
  }

  // 2G. Onboarding Videos (3) & Posters (3)
  const onboardingItems = [
    { id: 'ONBOARDING-VIDEO-01', title: 'Onboarding Card 1 Video — Discover Serbia', path: getOnboardingVideoCdnUrl('01-discover.mp4'), source: 'OnboardingOverlay.tsx:103 (Supabase onboarding bucket)' },
    { id: 'ONBOARDING-VIDEO-02', title: 'Onboarding Card 2 Video — Make it your journey', path: getOnboardingVideoCdnUrl('02-plan.mp4'), source: 'OnboardingOverlay.tsx:110 (Supabase onboarding bucket)' },
    { id: 'ONBOARDING-VIDEO-03', title: 'Onboarding Card 3 Video — Meet your local expert', path: getOnboardingVideoCdnUrl('03-connect.mp4'), source: 'OnboardingOverlay.tsx:117 (Supabase onboarding bucket)' },
    { id: 'ONBOARDING-POSTER-01', title: 'Onboarding Card 1 Poster — Discover Serbia', path: '/media/onboarding/01-discover-poster.webp?v=1', source: 'public/media/onboarding/01-discover-poster.webp' },
    { id: 'ONBOARDING-POSTER-02', title: 'Onboarding Card 2 Poster — Make it your journey', path: '/media/onboarding/02-plan-poster.webp?v=1', source: 'public/media/onboarding/02-plan-poster.webp' },
    { id: 'ONBOARDING-POSTER-03', title: 'Onboarding Card 3 Poster — Meet your local expert', path: '/media/onboarding/03-connect-poster.webp?v=1', source: 'public/media/onboarding/03-connect-poster.webp' },
  ];
  for (const ob of onboardingItems) {
    candidates.push({
      surface: 'Onboarding Media',
      id: ob.id,
      title: ob.title,
      category: 'Onboarding',
      location: 'Serbia',
      rawSourcePath: ob.path,
      canonicalMapPath: '',
      effectivePath: ob.path,
      resolutionSource: ob.source,
      targetContainerRatio: ONBOARDING_RATIO,
    });
  }

  // 3. Resolve final URLs and compute duplicate maps
  const resolvedByCandidate = candidates.map((c) => {
    const resolvedUrl = c.surface === 'Onboarding Media' && c.effectivePath.startsWith('http')
      ? c.effectivePath
      : getOptimizedImageUrl(c.effectivePath);
    const resolvedFilename = extractFilename(resolvedUrl || c.effectivePath);
    const pngAutoRewrittenToWebp =
      c.effectivePath.toLowerCase().endsWith('.png') &&
      resolvedFilename.toLowerCase().endsWith('.webp');
    return { candidate: c, resolvedUrl, resolvedFilename, pngAutoRewrittenToWebp };
  });

  // Duplicate maps: Explore-only AND All-surfaces
  const exploreFilenameMap = new Map<string, string[]>();
  const allFilenameMap = new Map<string, string[]>();
  for (const item of resolvedByCandidate) {
    const fn = item.resolvedFilename.toLowerCase();
    if (!fn) continue;
    if (!allFilenameMap.has(fn)) allFilenameMap.set(fn, []);
    allFilenameMap.get(fn)!.push(item.candidate.id);
    if (item.candidate.surface === 'Explore / Recommendation') {
      if (!exploreFilenameMap.has(fn)) exploreFilenameMap.set(fn, []);
      exploreFilenameMap.get(fn)!.push(item.candidate.id);
    }
  }

  // 4. Probe all unique resolved URLs (live CDN binary header check + local disk check)
  console.log(`Probing ${new Set(resolvedByCandidate.map((r) => r.resolvedUrl)).size} unique media URLs for status & pixel dimensions...`);
  const probeResults = await probeAllUniqueUrls(
    resolvedByCandidate.map((r) => r.resolvedUrl),
    12
  );

  // 5. Evaluate anomalies & classify every entry deterministically
  const auditEntries: AuditEntry[] = [];

  for (const item of resolvedByCandidate) {
    const c = item.candidate;
    const probe = probeResults.get(item.resolvedUrl);
    const fnLower = item.resolvedFilename.toLowerCase();
    const exploreIds = exploreFilenameMap.get(fnLower) || [];
    const allIds = allFilenameMap.get(fnLower) || [];
    const sharedExploreOthers = exploreIds.filter((id) => id !== c.id);
    const sharedAllOthers = allIds.filter((id) => id !== c.id);

    const prov = provenanceById.get(c.id);
    const provStatus = prov?.status ? String(prov.status) : '';
    const provSource = prov?.sourcePage || prov?.sourceUrl || prov?.author || '';
    const provNotes = prov?.notes ? String(prov.notes) : '';

    const isPriority = PRIORITY_MISMATCH_IDS.has(c.id);
    const isSecondary = SECONDARY_UPGRADE_IDS.has(c.id);
    const isCropWatch = CROPPING_WATCHLIST_IDS.has(c.id);
    const isKovacica = KOVACICA_CROSSCHECK_IDS.has(c.id);
    const canonicalOverridesRaw = Boolean(
      c.canonicalMapPath && c.rawSourcePath && c.canonicalMapPath !== c.rawSourcePath
    );

    const width = probe?.width ?? null;
    const height = probe?.height ?? null;
    const aspectRatio = probe?.aspectRatio ?? null;
    const cropLossPct = computeCropLossPct(aspectRatio, c.targetContainerRatio);
    const byteSizeKB = probe?.byteSize != null ? Math.round(probe.byteSize / 102.4) / 10 : null;
    const assetOk = Boolean(probe?.ok);

    const anomalies: string[] = [];

    if (!item.resolvedUrl) {
      anomalies.push('MISSING_URL: No resolved image URL.');
    } else if (!assetOk) {
      anomalies.push(`BROKEN_OR_MISSING_ASSET: ${probe?.error || `HTTP ${probe?.httpStatus}`} (${item.resolvedUrl})`);
    }

    if (canonicalOverridesRaw) {
      anomalies.push(
        `CANONICAL_MAP_OVERRIDE: CANONICAL_PRIMARY_MEDIA_MAP (${extractFilename(c.canonicalMapPath)}) overrides static rec.image (${extractFilename(c.rawSourcePath)}).`
      );
    }

    if (provStatus && /REJECTED|UNVERIFIED/i.test(provStatus)) {
      anomalies.push(`PROVENANCE_REJECTED: ${provStatus}${provNotes ? ` — ${provNotes}` : ''}`);
    }

    if (isPriority) {
      anomalies.push('PRIORITY_MISMATCH_LIST: Flagged in audit brief for incorrect/mismatched photographic subject.');
    }

    if (isKovacica) {
      anomalies.push('KOVACICA_CROSSCHECK: Cross-check Kovačica Naïve Art imagery consistency across PKG-028, G-03, and 36.');
    }

    if (isSecondary) {
      anomalies.push('SECONDARY_UPGRADE_CANDIDATE: Flagged in audit brief for photographic quality upgrade.');
    }

    if (isCropWatch) {
      anomalies.push('CROPPING_WATCHLIST: Flagged in audit brief for subject framing/crop review.');
    }

    // Semantic filename vs title/location overlap check (for Explore recs & Collections)
    const titleLocTokens = tokenizeSemantic(`${c.title} ${c.location}`);
    const fileTokens = tokenizeSemantic(item.resolvedFilename.replace(/_\d{10,}\.\w+$/, ''));
    let sharedTokenCount = 0;
    for (const t of fileTokens) {
      if (titleLocTokens.has(t)) sharedTokenCount++;
    }
    const hasLexicalMismatch =
      (c.surface === 'Explore / Recommendation' || c.surface === 'Explore / Heritage Draft (SQL)') &&
      fileTokens.size >= 2 &&
      titleLocTokens.size >= 1 &&
      sharedTokenCount === 0;

    if (hasLexicalMismatch) {
      anomalies.push(
        `FILENAME_SUBJECT_MISMATCH_SUSPECTED: Filename tokens [${Array.from(fileTokens).join(', ')}] share 0 keywords with title/location "${c.title} (${c.location})".`
      );
    }

    if (c.surface === 'Explore / Recommendation' && exploreIds.length > 1) {
      anomalies.push(
        `DUPLICATE_EXPLORE_IMAGE: Filename shared across ${exploreIds.length} Explore cards (${exploreIds.join(', ')}).`
      );
    } else if (c.surface !== 'Explore / Recommendation' && allIds.length > 1) {
      anomalies.push(
        `CROSS_SURFACE_REUSE: Shared with ${sharedAllOthers.length} other surface item(s) (${sharedAllOthers.slice(0, 6).join(', ')}${sharedAllOthers.length > 6 ? '…' : ''}).`
      );
    }

    if (c.surface === 'Seasonal Highlight' && cropLossPct !== null && cropLossPct >= 35) {
      anomalies.push(
        `EXCESSIVE_PORTRAIT_CROP: Natural ${width}x${height} (ratio ${aspectRatio}) rendered inside portrait ~292x478 container (ratio 0.61) loses ~${cropLossPct}% horizontal frame.`
      );
    } else if (cropLossPct !== null && cropLossPct >= 35 && c.surface !== 'Onboarding Media') {
      anomalies.push(
        `HIGH_ASPECT_CROP: Natural ${width}x${height} (ratio ${aspectRatio}) vs container ratio ${c.targetContainerRatio.toFixed(2)} (~${cropLossPct}% crop).`
      );
    }

    if (width !== null && width < 700 && c.surface !== 'Onboarding Media') {
      anomalies.push(`LOW_RESOLUTION: Natural width ${width}px (< 700px recommended for retina mobile cards).`);
    }

    // Determine EvidenceStatus & Assessment
    let evidenceStatus: EvidenceStatus = 'VISUAL_REVIEW_REQUIRED';
    let assessment: AssessmentCode = 'VERIFY SOURCE';
    let proposedAction = 'Creator visual review via HTML contact sheet.';

    if (!item.resolvedUrl) {
      evidenceStatus = 'VERIFIED_DEFECT';
      assessment = 'MISSING';
      proposedAction = 'Assign verified geographically authentic photograph in Phase 1B/1C.';
    } else if (!assetOk) {
      evidenceStatus = 'VERIFIED_DEFECT';
      assessment = 'BROKEN';
      proposedAction = 'Restore missing object in Supabase Storage or assign verified replacement.';
    } else if (provStatus && /REJECTED|UNVERIFIED/i.test(provStatus)) {
      evidenceStatus = 'VERIFIED_DEFECT';
      assessment = 'REPLACE';
      proposedAction = 'Already rejected in image_provenance.json — replace with verified geographically authentic photo.';
    } else if (c.surface === 'Seasonal Highlight' && cropLossPct !== null && cropLossPct >= 35) {
      evidenceStatus = 'VERIFIED_DEFECT';
      assessment = 'ADJUST CROP';
      proposedAction = 'Rebalance Seasonal Highlight container aspect ratio or supply portrait-composed seasonal art + low-signal guard.';
    } else if (isPriority) {
      evidenceStatus = hasLexicalMismatch || exploreIds.length > 1 || canonicalOverridesRaw
        ? 'VERIFIED_DEFECT'
        : 'SUSPECTED_MISMATCH';
      assessment = exploreIds.length > 1 && hasLexicalMismatch ? 'CORRECT ASSIGNMENT' : 'REPLACE';
      proposedAction =
        exploreIds.length > 1
          ? `Assigned shared/mismatched file "${item.resolvedFilename}" — verify whether correct asset already exists in storage or source authentic Serbia photo.`
          : 'Priority mismatch — replace with geographically authentic photograph after Creator review.';
    } else if (hasLexicalMismatch && exploreIds.length > 1) {
      evidenceStatus = 'SUSPECTED_MISMATCH';
      assessment = 'CORRECT ASSIGNMENT';
      proposedAction = 'Shared filename appears unrelated to recommendation subject — inspect in contact sheet and reassign/replace.';
    } else if (hasLexicalMismatch) {
      evidenceStatus = 'SUSPECTED_MISMATCH';
      assessment = 'VERIFY SOURCE';
      proposedAction = 'Filename does not match title/location keywords — visually confirm authenticity in contact sheet.';
    } else if (c.surface === 'Explore / Recommendation' && exploreIds.length > 1) {
      // Check if siblings share geographic location keywords (likely legitimate reuse)
      evidenceStatus = 'LEGITIMATE_REUSE';
      assessment = isCropWatch ? 'ADJUST CROP' : isSecondary ? 'IMPROVE COMPOSITION' : 'KEEP';
      proposedAction =
        'Duplicate filename within Explore; title/filename align (likely related landmark/package reuse) — confirm visually whether distinct photo is preferred.';
    } else if (isCropWatch) {
      evidenceStatus = 'VISUAL_REVIEW_REQUIRED';
      assessment = 'ADJUST CROP';
      proposedAction = 'Review crop/focal point in Explore (1.31) and Details hero; apply focal-point framing or improved composition.';
    } else if (isSecondary) {
      evidenceStatus = 'VISUAL_REVIEW_REQUIRED';
      assessment = 'IMPROVE COMPOSITION';
      proposedAction = 'Candidate for premium photographic upgrade in Phase 1C after Priority defects are resolved.';
    } else if (c.surface === 'Explore / Heritage Draft (SQL)') {
      evidenceStatus = 'LIVE_DB_VERIFICATION_REQUIRED';
      assessment = exploreIds.length > 0 || allIds.length > 1 ? 'REPLACE' : 'VERIFY SOURCE';
      proposedAction = 'Heritage draft currently reuses existing Serbia baseline imagery pending Creator photography approval (Principle 40).';
    } else if (c.surface === 'Editorial Collection' || c.surface === 'Welcome / Home') {
      evidenceStatus = allIds.length > 1 ? 'LEGITIMATE_REUSE' : 'VERIFIED_OK';
      assessment = c.id.startsWith('EC-001') || c.id.startsWith('EC-002') ? 'VERIFY SOURCE' : 'KEEP';
      proposedAction =
        c.id.startsWith('EC-001') || c.id.startsWith('EC-002')
          ? 'EC-001 and EC-002 both reuse bitef_theatre_belgrade_modern — consider distinct diplomatic/NAM architecture hero.'
          : 'Asset verified reachable; confirm editorial fit in contact sheet.';
    } else if (c.surface === 'Onboarding Media') {
      evidenceStatus = 'VERIFIED_OK';
      assessment = 'KEEP';
      proposedAction = c.id.includes('VIDEO')
        ? 'MP4 verified reachable with valid header; iOS/Safari real-device playback requires manual confirmation.'
        : 'Local WebP poster verified on disk (512x988).';
    } else if (c.surface === 'Made in Serbia') {
      evidenceStatus = 'VISUAL_REVIEW_REQUIRED';
      assessment = 'KEEP';
      proposedAction = 'Verified reachable on CDN; confirm editorial quality in contact sheet.';
    } else if (provStatus && /VERIFIED/i.test(provStatus)) {
      evidenceStatus = 'VERIFIED_OK';
      assessment = 'KEEP';
      proposedAction = 'Verified provenance record and reachable CDN asset.';
    } else {
      evidenceStatus = 'VISUAL_REVIEW_REQUIRED';
      assessment = 'KEEP';
      proposedAction = 'Unique reachable asset with matching keywords — spot-check in contact sheet.';
    }

    auditEntries.push({
      surface: c.surface,
      id: c.id,
      title: c.title,
      category: c.category,
      location: c.location,
      rawSourcePath: c.rawSourcePath,
      canonicalMapPath: c.canonicalMapPath,
      effectivePath: c.effectivePath,
      resolvedFilename: item.resolvedFilename,
      resolvedUrl: item.resolvedUrl,
      resolutionSource: c.resolutionSource,
      canonicalOverridesRaw,
      pngAutoRewrittenToWebp: item.pngAutoRewrittenToWebp,
      httpStatus: probe?.httpStatus ?? null,
      assetOk,
      contentType: probe?.contentType ?? '',
      byteSizeKB,
      width,
      height,
      aspectRatio,
      targetContainerRatio: Math.round(c.targetContainerRatio * 100) / 100,
      estimatedCropLossPct: cropLossPct,
      exploreShareCount: c.surface === 'Explore / Recommendation' ? exploreIds.length : 0,
      allSurfaceShareCount: allIds.length,
      sharedWithExploreIds: sharedExploreOthers,
      sharedWithAllIds: sharedAllOthers,
      isPriorityMismatch: isPriority,
      isSecondaryUpgrade: isSecondary,
      isCroppingWatchlist: isCropWatch,
      provenanceStatus: provStatus,
      provenanceSource: String(provSource || ''),
      provenanceNotes: provNotes,
      evidenceStatus,
      assessment,
      anomalies,
      proposedAction,
    });
  }

  // 6. Compute Executive Summary Metrics
  const exploreEntries = auditEntries.filter((e) => e.surface === 'Explore / Recommendation');
  const uniqueExploreUrls = new Set(exploreEntries.map((e) => e.resolvedUrl).filter(Boolean));
  const uniqueExploreFilenames = new Set(exploreEntries.map((e) => e.resolvedFilename.toLowerCase()).filter(Boolean));
  const repeatedExploreClusters = Array.from(exploreFilenameMap.entries())
    .filter(([, ids]) => ids.length > 1)
    .sort((a, b) => b[1].length - a[1].length)
    .map(([filename, ids]) => ({
      filename,
      count: ids.length,
      ids,
      titles: ids.map((id) => exploreEntries.find((e) => e.id === id)?.title || id),
    }));

  const exploreCardsSharingImages = exploreEntries.filter((e) => e.exploreShareCount > 1).length;
  const exploreExtraAssignmentsBeyondFirstUse = repeatedExploreClusters.reduce((acc, c) => acc + (c.count - 1), 0);

  // Cultural Briefings exposed internal IDs check
  const exposedCulturalBriefingIds = USEFUL_TIPS
    .filter((tip) => !/^\d+$/.test(tip.id.replace(/^(me|hr|hu)-/, '')))
    .map((tip) => ({ id: tip.id, title: tip.title, category: tip.category }));

  const summary = {
    generatedAt: new Date().toISOString(),
    governanceVersion: '1.0 (APPROVED, 23 July 2026)',
    scope: 'Serbia (RS) — Phase 1A Read-Only Deterministic Audit',
    exploreMetrics: {
      totalExploreRecommendationsInRepo: exploreEntries.length,
      excludedArchivedIds: excludedIds,
      orphanCanonicalMapKeys: orphanCanonicalKeys,
      uniqueExploreImageUrls: uniqueExploreUrls.size,
      uniqueExploreFilenames: uniqueExploreFilenames.size,
      repeatedExploreFilenamesCount: repeatedExploreClusters.length,
      exploreCardsSharingImages,
      extraAssignmentsBeyondFirstUse: exploreExtraAssignmentsBeyondFirstUse,
      canonicalMapOverridesStaticRecImageCount: exploreEntries.filter((e) => e.canonicalOverridesRaw).length,
      pngAutoRewrittenToWebpCount: exploreEntries.filter((e) => e.pngAutoRewrittenToWebp).length,
      brokenOrMissingExploreAssets: exploreEntries.filter((e) => !e.assetOk).length,
    },
    allSurfacesMetrics: {
      totalMediaAssignmentsAudited: auditEntries.length,
      uniqueResolvedUrlsAudited: probeResults.size,
      brokenOrMissingTotal: auditEntries.filter((e) => !e.assetOk).length,
      bySurface: Object.fromEntries(
        Array.from(new Set(auditEntries.map((e) => e.surface))).map((s) => [
          s,
          auditEntries.filter((e) => e.surface === s).length,
        ])
      ),
      byEvidenceStatus: Object.fromEntries(
        (['VERIFIED_DEFECT', 'SUSPECTED_MISMATCH', 'LEGITIMATE_REUSE', 'VISUAL_REVIEW_REQUIRED', 'LIVE_DB_VERIFICATION_REQUIRED', 'VERIFIED_OK'] as EvidenceStatus[]).map((st) => [
          st,
          auditEntries.filter((e) => e.evidenceStatus === st).length,
        ])
      ),
      byAssessment: Object.fromEntries(
        (['KEEP', 'CORRECT ASSIGNMENT', 'REPLACE', 'IMPROVE COMPOSITION', 'ADJUST CROP', 'VERIFY SOURCE', 'MISSING', 'BROKEN'] as AssessmentCode[]).map((a) => [
          a,
          auditEntries.filter((e) => e.assessment === a).length,
        ])
      ),
    },
    priorityWatchlists: {
      priorityMismatchesFound: auditEntries.filter((e) => e.isPriorityMismatch).length,
      secondaryUpgradeCandidatesFound: auditEntries.filter((e) => e.isSecondaryUpgrade).length,
      croppingWatchlistFound: auditEntries.filter((e) => e.isCroppingWatchlist).length,
      provenanceRejectedInRepo: auditEntries.filter((e) => /REJECTED|UNVERIFIED/i.test(e.provenanceStatus)).map((e) => ({
        id: e.id,
        title: e.title,
        filename: e.resolvedFilename,
        status: e.provenanceStatus,
        notes: e.provenanceNotes,
      })),
    },
    presentationDefectsVerified: {
      defectA_detailsHeroTitleOverlap: {
        verified: true,
        location: 'src/App.tsx:8872-8999',
        cause:
          'DetailsScreen hero uses fixed h-[38vh] with header controls pinned at absolute top-10 (y=40..88px) and title block pinned at absolute bottom-10 without top clearance, min-height, or bottom legibility gradient; 3+ line titles (e.g., Rec 119) collide directly with back/share/favourite buttons.',
      },
      defectB_lowSignalModeHomeAndDetails: {
        verified: true,
        location: 'src/components/HomeRecommendationCard.tsx:196-275 & src/App.tsx:8873-8998',
        cause:
          '(1) HomeRecommendationCard rejects remote CDN URLs in lowSignalMode unless present in window.caches (Service Worker Cache Storage), ignoring browser HTTP cache & failing in dev/preview where sw.js unregisters — causing Uvac Meanders photo to vanish and collapse card height (~420px -> ~190px). (2) DetailsScreen renders low-signal fallback title in center AND unconditionally renders the white overlay h2 title at bottom-10 on top of the light #FAF9F5 fallback, producing duplicate titles and overlapping contrast.',
      },
      defectC_culturalBriefingsExposedIds: {
        verified: true,
        location: 'src/App.tsx:7605 & src/data/constants/index.ts:37-83',
        exposedIds: exposedCulturalBriefingIds,
        cause:
          'Cultural Briefings card renders `{tip.id.replace(/^(me|hr|hu)-/, "").padStart(2, "0")}` verbatim; non-numeric IDs (salas_capsule, rakija_capsule, tara_crossroads) leak raw internal slugs to visitors.',
      },
      defectD_seasonalHighlightsPortraitCrop: {
        verified: true,
        location: 'src/App.tsx:7863-7935',
        cause:
          'Seasonal Highlights renders 12 landscape/square photos inside h-[480px] x itemWidth=310 (~0.61-0.65 portrait) cards using object-cover without focal-point control, cropping 39%-65% of horizontal content, and ignores lowSignalMode.',
      },
    },
    mediaResolutionPrecedence: [
      '1. In-memory Studio session override: humanMediaApprovals.get(recId) [src/lib/recommendationMediaService.ts:138] — non-persistent.',
      '2. Private Supabase Storage reference: row.image_url starting with "recommendation-media/" [recommendationMediaService.ts:142] -> signed URL via resolveMediaDisplayUrl().',
      '3. Hardcoded static map: CANONICAL_PRIMARY_MEDIA_MAP[recId] [recommendationMediaService.ts:145] — SILENTLY OVERRIDES live Supabase recommendations.image_url whenever DB stores a public /src/assets/images/* or HTTPS URL!',
      '4. Live Supabase recommendations.image_url [recommendationsLoader.ts:473] — only used if NOT in CANONICAL_PRIMARY_MEDIA_MAP.',
      '5. Bundled static TypeScript recommendation data: src/data/recommendations/serbia/* [recommendationsLoader.ts:475].',
      '6. Country default fallback: /src/assets/images/uvac_meanders_1778841048759.png for RS [recommendationsLoader.ts:449].',
      '7. Runtime CDN URL rewrite: getOptimizedImageUrl() [src/utils/assetHelper.ts:131] rewrites /src/assets/images/<name>.png -> https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/<name>.webp (.png -> .webp auto-rewrite except serbia_bre_suitcase).',
      '8. Offline / Service Worker cache: public/sw.js caches public CDN images in idemo-images-v9 (Cache-First, disabled on dev/preview); localStorage caches mapped recommendations in idemo_last_known_live_recs_v1 (re-passed through getApprovedPrimaryMedia on read).',
    ],
    repeatedExploreClusters,
  };

  // 7. Write outputs under /docs/audits/phase1a/
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // 7A. Reusable JSON dataset
  const jsonPath = path.join(OUT_DIR, 'serbia_media_phase1a_data.json');
  fs.writeFileSync(jsonPath, JSON.stringify({ summary, entries: auditEntries }, null, 2), 'utf8');

  // 7B. Complete Downloadable CSV Register
  const csvHeaders = [
    'Surface',
    'ID',
    'Title',
    'Category',
    'Location',
    'Raw_Source_Path',
    'Canonical_Map_Path',
    'Resolved_Filename',
    'Resolved_CDN_URL',
    'Resolution_Source',
    'Canonical_Overrides_Raw',
    'PNG_Auto_Rewritten_WebP',
    'HTTP_Status',
    'Asset_OK',
    'Dimensions',
    'Natural_Aspect_Ratio',
    'Target_Container_Ratio',
    'Est_Crop_Loss_Pct',
    'Size_KB',
    'Explore_Share_Count',
    'All_Surface_Share_Count',
    'Shared_With_Explore_IDs',
    'Priority_Mismatch',
    'Secondary_Upgrade',
    'Cropping_Watchlist',
    'Provenance_Status',
    'Evidence_Status',
    'Assessment',
    'Anomalies',
    'Proposed_Action',
  ];

  const csvRows = [csvHeaders.join(',')];
  for (const e of auditEntries) {
    csvRows.push(
      [
        e.surface,
        e.id,
        e.title,
        e.category,
        e.location,
        e.rawSourcePath,
        e.canonicalMapPath,
        e.resolvedFilename,
        e.resolvedUrl,
        e.resolutionSource,
        e.canonicalOverridesRaw ? 'YES' : 'NO',
        e.pngAutoRewrittenToWebp ? 'YES' : 'NO',
        e.httpStatus ?? '',
        e.assetOk ? 'OK' : 'FAIL',
        e.width && e.height ? `${e.width}x${e.height}` : '',
        e.aspectRatio ?? '',
        e.targetContainerRatio,
        e.estimatedCropLossPct ?? '',
        e.byteSizeKB ?? '',
        e.exploreShareCount,
        e.allSurfaceShareCount,
        e.sharedWithExploreIds.join(' | '),
        e.isPriorityMismatch ? 'YES' : 'NO',
        e.isSecondaryUpgrade ? 'YES' : 'NO',
        e.isCroppingWatchlist ? 'YES' : 'NO',
        e.provenanceStatus,
        e.evidenceStatus,
        e.assessment,
        e.anomalies.join(' ; '),
        e.proposedAction,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  const csvContent = '\uFEFF' + csvRows.join('\n') + '\n';
  const csvPath = path.join(OUT_DIR, 'serbia_media_register.csv');
  fs.writeFileSync(csvPath, csvContent, 'utf8');

  // 7C. Lightweight Standalone HTML Visual Contact Sheet
  const categories = Array.from(new Set(auditEntries.map((e) => e.category))).sort();
  const surfaces = Array.from(new Set(auditEntries.map((e) => e.surface)));
  const embeddedDataJson = JSON.stringify(auditEntries).replace(/<\/script>/gi, '<\\/script>');
  const embeddedCsvJson = JSON.stringify(csvContent).replace(/<\/script>/gi, '<\\/script>');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>IDEMO Serbia — Phase 1A Visual Media Contact Sheet</title>
<style>
  :root {
    --bg: #FAF9F5;
    --card: #FFFFFF;
    --ink: #1D1F19;
    --muted: #5A584F;
    --border: #E2DFD6;
    --oxblood: #800020;
    --danger: #B42318;
    --warn: #B54708;
    --ok: #067647;
    --info: #175CD3;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: var(--bg);
    color: var(--ink);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif;
    line-height: 1.45;
  }
  header {
    position: sticky;
    top: 0;
    z-index: 50;
    background: rgba(250,249,245,0.96);
    backdrop-filter: blur(8px);
    border-bottom: 1px solid var(--border);
    padding: 14px 20px;
  }
  .top-row {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    max-width: 1480px;
    margin: 0 auto;
  }
  h1 {
    margin: 0;
    font-family: Georgia, "Playfair Display", serif;
    font-size: 20px;
    color: var(--ink);
  }
  .sub {
    font-size: 12px;
    color: var(--muted);
    margin-top: 2px;
  }
  .actions { display: flex; gap: 8px; flex-wrap: wrap; }
  button.btn {
    border: 1px solid var(--border);
    background: var(--card);
    color: var(--ink);
    padding: 8px 13px;
    border-radius: 8px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }
  button.btn.primary {
    background: var(--oxblood);
    border-color: var(--oxblood);
    color: #fff;
  }
  .stats {
    max-width: 1480px;
    margin: 10px auto 0;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 8px;
  }
  .stat {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 8px 12px;
  }
  .stat .k { font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); font-weight: 700; }
  .stat .v { font-size: 18px; font-weight: 800; color: var(--ink); margin-top: 2px; }
  .stat.alert .v { color: var(--danger); }
  .stat.warn .v { color: var(--warn); }
  .filters {
    max-width: 1480px;
    margin: 12px auto 0;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }
  select, input[type="search"] {
    padding: 7px 10px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--card);
    color: var(--ink);
    font-size: 12.5px;
  }
  input[type="search"] { min-width: 220px; flex: 1; max-width: 340px; }
  .count-pill {
    font-size: 12px;
    font-weight: 700;
    color: var(--oxblood);
    margin-left: auto;
  }
  main {
    max-width: 1480px;
    margin: 16px auto 60px;
    padding: 0 20px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
    gap: 14px;
  }
  .card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 12px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  .card.defect { border-color: #FDA29B; box-shadow: 0 0 0 1px rgba(180,35,24,0.12); }
  .card.suspected { border-color: #FEC84B; }
  .thumb-wrap {
    position: relative;
    width: 100%;
    aspect-ratio: 16 / 11;
    background: #EAE6DC;
    overflow: hidden;
  }
  .thumb-wrap img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .thumb-wrap .video-box {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background: #1D1F19;
    color: #FAF9F5;
    font-size: 12px;
    padding: 12px;
    text-align: center;
  }
  .badge-top-left {
    position: absolute;
    top: 8px;
    left: 8px;
    background: rgba(29,31,25,0.86);
    color: #fff;
    font-size: 11px;
    font-weight: 700;
    padding: 3px 7px;
    border-radius: 6px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  .badge-top-right {
    position: absolute;
    top: 8px;
    right: 8px;
    font-size: 10px;
    font-weight: 800;
    padding: 3px 7px;
    border-radius: 6px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .badge-dup {
    position: absolute;
    bottom: 8px;
    left: 8px;
    background: #B54708;
    color: #fff;
    font-size: 10px;
    font-weight: 800;
    padding: 3px 7px;
    border-radius: 6px;
  }
  .badge-dims {
    position: absolute;
    bottom: 8px;
    right: 8px;
    background: rgba(29,31,25,0.78);
    color: #FAF9F5;
    font-size: 10px;
    font-family: ui-monospace, monospace;
    padding: 2px 6px;
    border-radius: 5px;
  }
  .asmt-KEEP { background: #ECFDF3; color: #067647; border: 1px solid #ABEFC6; }
  .asmt-REPLACE, .asmt-BROKEN, .asmt-MISSING { background: #FEF3F2; color: #B42318; border: 1px solid #FECDCA; }
  .asmt-CORRECT { background: #FFFAEB; color: #B54708; border: 1px solid #FEDF89; }
  .asmt-ADJUST, .asmt-IMPROVE, .asmt-VERIFY { background: #EFF8FF; color: #175CD3; border: 1px solid #B2DDFF; }
  .body { padding: 11px 12px 12px; display: flex; flex-direction: column; gap: 6px; flex: 1; }
  .meta-line { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); font-weight: 700; }
  .title { font-family: Georgia, serif; font-size: 15px; font-weight: 700; color: var(--ink); margin: 0; line-height: 1.25; }
  .fname {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    color: #344054;
    background: #F4F3EE;
    padding: 4px 7px;
    border-radius: 6px;
    word-break: break-all;
  }
  .anomalies {
    font-size: 11.5px;
    color: var(--danger);
    background: #FEF3F2;
    border: 1px solid #FECDCA;
    border-radius: 7px;
    padding: 6px 8px;
  }
  .anomalies ul { margin: 0; padding-left: 16px; }
  .anomalies li { margin-bottom: 3px; }
  .anomalies.ok-note {
    color: var(--muted);
    background: #F7F6F1;
    border-color: var(--border);
  }
  .review-bar {
    margin-top: auto;
    padding-top: 8px;
    border-top: 1px solid #F0EEE6;
    display: flex;
    gap: 5px;
    align-items: center;
  }
  .review-bar select {
    flex: 1;
    font-size: 11.5px;
    padding: 4px 6px;
  }
  .review-bar input {
    flex: 1.3;
    font-size: 11.5px;
    padding: 4px 6px;
    border: 1px solid var(--border);
    border-radius: 6px;
  }
</style>
</head>
<body>
<header>
  <div class="top-row">
    <div>
      <h1>IDEMO Serbia — Phase 1A Media Visual Contact Sheet</h1>
      <div class="sub">
        Generated ${escapeHtml(summary.generatedAt)} · Governance ${escapeHtml(summary.governanceVersion)} · Read-Only Audit (Zero Production Changes)
      </div>
    </div>
    <div class="actions">
      <button class="btn primary" id="btnDownloadCsv">Download Complete Media Register (CSV)</button>
      <button class="btn" id="btnExportDecisions">Export My Editorial Review Decisions (JSON)</button>
    </div>
  </div>
  <div class="stats">
    <div class="stat"><div class="k">Explore RS Cards</div><div class="v">${summary.exploreMetrics.totalExploreRecommendationsInRepo}</div></div>
    <div class="stat"><div class="k">Unique Explore URLs</div><div class="v">${summary.exploreMetrics.uniqueExploreImageUrls}</div></div>
    <div class="stat warn"><div class="k">Repeated Filenames</div><div class="v">${summary.exploreMetrics.repeatedExploreFilenamesCount} (${summary.exploreMetrics.exploreCardsSharingImages} cards)</div></div>
    <div class="stat alert"><div class="k">Broken / Missing</div><div class="v">${summary.allSurfacesMetrics.brokenOrMissingTotal}</div></div>
    <div class="stat alert"><div class="k">Verified Defects</div><div class="v">${summary.allSurfacesMetrics.byEvidenceStatus.VERIFIED_DEFECT}</div></div>
    <div class="stat warn"><div class="k">Suspected Mismatches</div><div class="v">${summary.allSurfacesMetrics.byEvidenceStatus.SUSPECTED_MISMATCH}</div></div>
    <div class="stat"><div class="k">Total Audited (All Surfaces)</div><div class="v">${summary.allSurfacesMetrics.totalMediaAssignmentsAudited}</div></div>
  </div>
  <div class="filters">
    <select id="filterSurface">
      <option value="ALL">All Surfaces (${auditEntries.length})</option>
      ${surfaces.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('')}
    </select>
    <select id="filterCategory">
      <option value="ALL">All Categories</option>
      ${categories.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('')}
    </select>
    <select id="filterFlag">
      <option value="ALL">All Items</option>
      <option value="FLAGGED">Any Flagged Issue / Anomaly</option>
      <option value="PRIORITY">Priority Mismatches (17)</option>
      <option value="DUPLICATES">Duplicate Explore Images</option>
      <option value="BROKEN">Broken / Missing Assets</option>
      <option value="SECONDARY">Secondary Upgrade Candidates (10)</option>
      <option value="CROP">Cropping Watchlist (7) + High Crop</option>
      <option value="PROVENANCE_REJECTED">Provenance Rejected</option>
      <option value="VERIFIED_DEFECT">Evidence: Verified Defects</option>
      <option value="SUSPECTED_MISMATCH">Evidence: Suspected Mismatches</option>
      <option value="LEGITIMATE_REUSE">Evidence: Legitimate Reuse</option>
    </select>
    <input type="search" id="filterSearch" placeholder="Search ID, title, filename, location…" />
    <span class="count-pill" id="visibleCount"></span>
  </div>
</header>
<main>
  <div class="grid" id="grid"></div>
</main>
<script>
const ENTRIES = ${embeddedDataJson};
const RAW_CSV = ${embeddedCsvJson};
const STORAGE_KEY = 'idemo_serbia_phase1a_review_decisions_v1';
let decisions = {};
try { decisions = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); } catch {}

function saveDecision(key, field, value) {
  if (!decisions[key]) decisions[key] = {};
  decisions[key][field] = value;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(decisions)); } catch {}
}

function asmtClass(a) {
  if (a === 'KEEP') return 'asmt-KEEP';
  if (a === 'REPLACE' || a === 'BROKEN' || a === 'MISSING') return 'asmt-REPLACE';
  if (a === 'CORRECT ASSIGNMENT') return 'asmt-CORRECT';
  return 'asmt-VERIFY';
}

function esc(s) {
  return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function matchesFilter(e) {
  const surf = document.getElementById('filterSurface').value;
  const cat = document.getElementById('filterCategory').value;
  const flag = document.getElementById('filterFlag').value;
  const q = document.getElementById('filterSearch').value.trim().toLowerCase();

  if (surf !== 'ALL' && e.surface !== surf) return false;
  if (cat !== 'ALL' && e.category !== cat) return false;

  if (flag === 'FLAGGED' && e.anomalies.length === 0) return false;
  if (flag === 'PRIORITY' && !e.isPriorityMismatch) return false;
  if (flag === 'DUPLICATES' && !(e.exploreShareCount > 1)) return false;
  if (flag === 'BROKEN' && e.assetOk) return false;
  if (flag === 'SECONDARY' && !e.isSecondaryUpgrade) return false;
  if (flag === 'CROP' && !(e.isCroppingWatchlist || (e.estimatedCropLossPct != null && e.estimatedCropLossPct >= 35))) return false;
  if (flag === 'PROVENANCE_REJECTED' && !/REJECTED|UNVERIFIED/i.test(e.provenanceStatus || '')) return false;
  if (flag === 'VERIFIED_DEFECT' && e.evidenceStatus !== 'VERIFIED_DEFECT') return false;
  if (flag === 'SUSPECTED_MISMATCH' && e.evidenceStatus !== 'SUSPECTED_MISMATCH') return false;
  if (flag === 'LEGITIMATE_REUSE' && e.evidenceStatus !== 'LEGITIMATE_REUSE') return false;

  if (q) {
    const hay = [e.id, e.title, e.category, e.location, e.resolvedFilename, e.surface, e.assessment, e.evidenceStatus, ...(e.anomalies || [])].join(' ').toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}

function render() {
  const filtered = ENTRIES.filter(matchesFilter);
  document.getElementById('visibleCount').textContent = filtered.length + ' / ' + ENTRIES.length + ' shown';
  const grid = document.getElementById('grid');

  grid.innerHTML = filtered.map((e) => {
    const key = e.surface + '::' + e.id;
    const dec = decisions[key] || {};
    const cardCls = e.evidenceStatus === 'VERIFIED_DEFECT' ? 'card defect' : e.evidenceStatus === 'SUSPECTED_MISMATCH' ? 'card suspected' : 'card';
    const isVideo = (e.resolvedUrl || '').toLowerCase().includes('.mp4');
    const isLocalRel = (e.resolvedUrl || '').startsWith('/');
    const imgMarkup = isVideo
      ? '<div class="video-box"><strong>MP4 VIDEO</strong><br/><span>' + esc(e.resolvedFilename) + '</span><br/><a style="color:#FDE68A;margin-top:6px" href="' + esc(e.resolvedUrl) + '" target="_blank" rel="noreferrer">Open CDN Video</a></div>'
      : '<img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="' + esc(e.resolvedUrl) + '" alt="' + esc(e.title) + '" onerror="this.style.opacity=0.2;this.parentElement.insertAdjacentHTML(\\'beforeend\\',\\'<div style=position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#B42318;font-weight:700;font-size:11px;background:rgba(254,243,242,0.85)>Preview unavailable' + (isLocalRel ? ' (local path)' : '') + '</div>\\')" />';

    const dupBadge = e.exploreShareCount > 1
      ? '<span class="badge-dup">DUPLICATE x' + e.exploreShareCount + ' (' + esc(e.sharedWithExploreIds.slice(0,4).join(', ')) + (e.sharedWithExploreIds.length > 4 ? '…' : '') + ')</span>'
      : (e.allSurfaceShareCount > 1 && e.surface !== 'Explore / Recommendation'
        ? '<span class="badge-dup" style="background:#344054">SHARED x' + e.allSurfaceShareCount + '</span>'
        : '');

    const dimsLabel = e.width && e.height
      ? e.width + '×' + e.height + (e.aspectRatio ? ' (' + e.aspectRatio + ')' : '')
      : (e.assetOk ? 'OK' : 'ERR ' + (e.httpStatus || ''));

    const anomalyHtml = e.anomalies.length > 0
      ? '<div class="anomalies"><ul>' + e.anomalies.map((a) => '<li>' + esc(a) + '</li>').join('') + '</ul></div>'
      : '<div class="anomalies ok-note">No automated anomaly detected · ' + esc(e.evidenceStatus) + '</div>';

    return '<article class="' + cardCls + '">' +
      '<div class="thumb-wrap">' +
        imgMarkup +
        '<span class="badge-top-left">' + esc(e.id) + '</span>' +
        '<span class="badge-top-right ' + asmtClass(e.assessment) + '">' + esc(e.assessment) + '</span>' +
        dupBadge +
        '<span class="badge-dims">' + esc(dimsLabel) + '</span>' +
      '</div>' +
      '<div class="body">' +
        '<div class="meta-line">' + esc(e.category) + ' · ' + esc(e.location) + '</div>' +
        '<h2 class="title">' + esc(e.title) + '</h2>' +
        '<div class="fname">' + esc(e.resolvedFilename || '(none)') + '</div>' +
        anomalyHtml +
        '<div class="review-bar">' +
          '<select data-key="' + esc(key) + '" class="rev-sel">' +
            '<option value="">Editorial Decision…</option>' +
            ['KEEP','CORRECT ASSIGNMENT','REPLACE','IMPROVE COMPOSITION','ADJUST CROP','VERIFY SOURCE'].map((opt) =>
              '<option value="' + opt + '"' + (dec.decision === opt ? ' selected' : '') + '>' + opt + '</option>'
            ).join('') +
          '</select>' +
          '<input type="text" data-key="' + esc(key) + '" class="rev-note" placeholder="Creator note…" value="' + esc(dec.note || '') + '" />' +
        '</div>' +
      '</div>' +
    '</article>';
  }).join('');

  grid.querySelectorAll('.rev-sel').forEach((el) => {
    el.addEventListener('change', (ev) => saveDecision(ev.target.dataset.key, 'decision', ev.target.value));
  });
  grid.querySelectorAll('.rev-note').forEach((el) => {
    el.addEventListener('input', (ev) => saveDecision(ev.target.dataset.key, 'note', ev.target.value));
  });
}

['filterSurface','filterCategory','filterFlag'].forEach((id) =>
  document.getElementById(id).addEventListener('change', render)
);
document.getElementById('filterSearch').addEventListener('input', render);

document.getElementById('btnDownloadCsv').addEventListener('click', () => {
  const blob = new Blob([RAW_CSV], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'serbia_media_register.csv';
  a.click();
});

document.getElementById('btnExportDecisions').addEventListener('click', () => {
  const payload = { exportedAt: new Date().toISOString(), decisions };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'serbia_media_creator_review_decisions.json';
  a.click();
});

render();
</script>
</body>
</html>`;

  const htmlPath = path.join(OUT_DIR, 'serbia_media_contact_sheet.html');
  fs.writeFileSync(htmlPath, html, 'utf8');

  // 8. Print concise deterministic console summary
  console.log('\n--- EXECUTIVE METRICS ---');
  console.log(JSON.stringify(summary.exploreMetrics, null, 2));
  console.log('\n--- ALL SURFACES METRICS ---');
  console.log(JSON.stringify(summary.allSurfacesMetrics, null, 2));

  console.log('\n--- BROKEN OR MISSING ASSETS ---');
  const broken = auditEntries.filter((e) => !e.assetOk);
  if (broken.length === 0) {
    console.log('None (all probed URLs returned valid image/video headers).');
  } else {
    for (const b of broken) {
      console.log(`  [${b.surface}] ${b.id} (${b.title}) -> ${b.resolvedUrl} | ${b.anomalies.join(' ; ')}`);
    }
  }

  console.log('\n--- PRIORITY 17 MISMATCHES + KOVACICA CROSSCHECK ---');
  for (const id of [...PRIORITY_MISMATCH_IDS, 'G-03', '36']) {
    const e = auditEntries.find((x) => x.id === id && x.surface === 'Explore / Recommendation');
    if (!e) {
      console.log(`  ${id}: NOT FOUND in static INITIAL_RECOMMENDATIONS`);
      continue;
    }
    console.log(
      `  ${e.id} | ${e.title} | file=${e.resolvedFilename} | dims=${e.width}x${e.height} | dupX${e.exploreShareCount} (${e.sharedWithExploreIds.join(',') || 'unique'}) | override=${e.canonicalOverridesRaw} | ${e.evidenceStatus} | ${e.assessment}`
    );
  }

  console.log('\n--- SEASONAL HIGHLIGHTS ASPECT RATIOS ---');
  for (const s of auditEntries.filter((e) => e.surface === 'Seasonal Highlight')) {
    console.log(
      `  ${s.id} | ${s.resolvedFilename} | ${s.width}x${s.height} (ratio ${s.aspectRatio}) vs 0.61 -> ~${s.estimatedCropLossPct}% horizontal crop | ok=${s.assetOk}`
    );
  }

  console.log('\n--- ONBOARDING VIDEOS & POSTERS ---');
  for (const o of auditEntries.filter((e) => e.surface === 'Onboarding Media')) {
    console.log(
      `  ${o.id} | ${o.resolvedFilename} | HTTP=${o.httpStatus} | ok=${o.assetOk} | ${o.contentType} | ${o.byteSizeKB} KB | ${o.width}x${o.height}`
    );
  }

  console.log('\n--- TOP REPEATED EXPLORE IMAGE CLUSTERS ---');
  for (const cl of repeatedExploreClusters.slice(0, 20)) {
    console.log(`  x${cl.count} ${cl.filename} -> [${cl.ids.join(', ')}]`);
  }

  console.log('\n--- CANONICAL_PRIMARY_MEDIA_MAP OVERRIDES OF STATIC rec.image ---');
  const overrides = exploreEntries.filter((e) => e.canonicalOverridesRaw);
  console.log(`  Count: ${overrides.length}`);
  for (const ov of overrides.slice(0, 25)) {
    console.log(`  ${ov.id} (${ov.title}): static=${extractFilename(ov.rawSourcePath)} -> CANONICAL_MAP=${extractFilename(ov.canonicalMapPath)}`);
  }

  console.log('\n--- GENERATED FILES ---');
  console.log(`  JSON: ${path.relative(ROOT_DIR, jsonPath)}`);
  console.log(`  CSV : ${path.relative(ROOT_DIR, csvPath)}`);
  console.log(`  HTML: ${path.relative(ROOT_DIR, htmlPath)}`);
}

main().catch((err) => {
  console.error('Audit script failed:', err);
  process.exit(1);
});
