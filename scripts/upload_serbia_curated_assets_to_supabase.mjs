#!/usr/bin/env node
/**
 * IDEMO Serbia Visual Upgrade — Curated WebP Uploader & Verifier -> Supabase Storage (`idemo-public-assets`)
 *
 * Uploads ALL 75 Creator-approved Serbia visual upgrade WebP assets from:
 *   public/media/serbia-curated/<filename>.webp
 * to Supabase Storage public CDN bucket `idemo-public-assets` at:
 *   media/serbia-curated/<filename>.webp
 *
 * Public CDN URL:
 *   https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/<filename>.webp
 *
 * Covers all approved work to date:
 *   - Phase 1C Track A (16 curated Wikimedia Commons self-hosted WebPs)
 *   - Phase 2B Batch 1 (10 approved Class A reference-based editorial WebPs)
 *   - Phase 2B Batch 2 (38 approved Class A WebPs: 21 recs + 8 EC slots + 9 UI/seasonal/welcome cards)
 *   - Phase 2C Class B (8 approved non-generative darkroom WebPs; 156 Perkov Salaš excluded)
 *   - Phase 2C Class C Photo v2 (3 approved ultra-realistic photos: PKG-028, PKG-024, 129; 125 excluded)
 *
 * Usage:
 *   1) Upload + verify all 75 files:
 *      SUPABASE_SERVICE_ROLE_KEY="eyJ..." node scripts/upload_serbia_curated_assets_to_supabase.mjs
 *
 *   2) Verify only (public HTTP 200 + byte-length check, no secret key required):
 *      node scripts/upload_serbia_curated_assets_to_supabase.mjs --verify-only
 *
 * Optional env vars:
 *   SUPABASE_URL     (default: https://xapjtuvhrncxdlgqhckc.supabase.co)
 *   SUPABASE_BUCKET  (default: idemo-public-assets)
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://xapjtuvhrncxdlgqhckc.supabase.co').replace(/\/+$/, '');
const BUCKET = process.env.SUPABASE_BUCKET || 'idemo-public-assets';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const VERIFY_ONLY = process.argv.includes('--verify-only');
const LOCAL_DIR = path.join(process.cwd(), 'public', 'media', 'serbia-curated');
const STORAGE_PREFIX = 'media/serbia-curated';
const CONCURRENCY = 6;
const MAX_RETRIES = 3;

const MIME_MAP = {
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
};

function getMimeType(filename) {
  return MIME_MAP[path.extname(filename).toLowerCase()] || null;
}

function collectFiles() {
  if (!fs.existsSync(LOCAL_DIR)) {
    throw new Error(`Directory not found: ${LOCAL_DIR}`);
  }
  const items = [];
  for (const entry of fs.readdirSync(LOCAL_DIR, { withFileTypes: true })) {
    if (!entry.isFile() || entry.name.startsWith('.')) continue;
    const contentType = getMimeType(entry.name);
    if (!contentType) continue;
    const fullPath = path.join(LOCAL_DIR, entry.name);
    const stat = fs.statSync(fullPath);
    if (stat.size <= 0) continue;
    const sha256 = crypto.createHash('sha256').update(fs.readFileSync(fullPath)).digest('hex');
    items.push({
      filename: entry.name,
      fullPath,
      storageKey: `${STORAGE_PREFIX}/${entry.name}`,
      bytes: stat.size,
      contentType,
      sha256,
    });
  }
  return items.sort((a, b) => a.filename.localeCompare(b.filename));
}

function encodeStoragePath(storageKey) {
  return storageKey.split('/').map(encodeURIComponent).join('/');
}

async function ensureBucketExists() {
  const res = await fetch(`${SUPABASE_URL}/storage/v1/bucket/${BUCKET}`, {
    headers: {
      Authorization: `Bearer ${SERVICE_KEY}`,
      apikey: SERVICE_KEY,
    },
  });
  if (res.ok) {
    console.log(`[BUCKET] Verified existing public bucket: ${BUCKET}`);
    return;
  }
  throw new Error(`Bucket "${BUCKET}" not accessible (HTTP ${res.status}). Verify SUPABASE_SERVICE_ROLE_KEY and bucket name.`);
}

async function uploadOne(item) {
  const buffer = fs.readFileSync(item.fullPath);
  const encodedPath = encodeStoragePath(item.storageKey);
  const url = `${SUPABASE_URL}/storage/v1/object/${BUCKET}/${encodedPath}`;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${SERVICE_KEY}`,
          apikey: SERVICE_KEY,
          'Content-Type': item.contentType,
          'cache-control': 'public, max-age=31536000, immutable',
          'x-upsert': 'true',
        },
        body: buffer,
      });
      if (res.ok) {
        return { storageKey: item.storageKey, ok: true, bytes: buffer.length };
      }
      const errText = await res.text();
      if (attempt === MAX_RETRIES) {
        return { storageKey: item.storageKey, ok: false, error: `HTTP ${res.status}: ${errText}` };
      }
    } catch (err) {
      if (attempt === MAX_RETRIES) {
        return { storageKey: item.storageKey, ok: false, error: err?.message || String(err) };
      }
    }
    await new Promise((r) => setTimeout(r, attempt * 600));
  }
}

async function verifyOne(item) {
  const encodedPath = encodeStoragePath(item.storageKey);
  const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${encodedPath}`;
  try {
    const res = await fetch(publicUrl, { method: 'HEAD' });
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const contentLength = Number(res.headers.get('content-length') || 0);
    const ok =
      res.status === 200 &&
      contentType.startsWith('image/') &&
      (contentLength === 0 || contentLength === item.bytes);
    return {
      storageKey: item.storageKey,
      publicUrl,
      ok,
      status: res.status,
      contentType,
      expectedBytes: item.bytes,
      contentLength,
    };
  } catch (err) {
    return { storageKey: item.storageKey, publicUrl, ok: false, status: 0, error: err?.message || String(err) };
  }
}

async function runPool(items, worker) {
  const results = [];
  let cursor = 0;
  async function next() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
      if ((idx + 1) % 15 === 0 || idx + 1 === items.length) {
        console.log(`  Progress: ${idx + 1}/${items.length}`);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, next));
  return results;
}

async function main() {
  const items = collectFiles();
  const totalMB = (items.reduce((s, i) => s + i.bytes, 0) / 1048576).toFixed(2);
  console.log(`[IDEMO SERBIA CDN] Target: ${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${STORAGE_PREFIX}/`);
  console.log(`[IDEMO SERBIA CDN] Local approved curated assets: ${items.length} files (${totalMB} MB)`);

  if (items.length === 0) {
    console.error('[IDEMO SERBIA CDN] ERROR: No files found in public/media/serbia-curated/');
    process.exit(1);
  }

  if (!VERIFY_ONLY) {
    if (!SERVICE_KEY) {
      console.error('ERROR: Set SUPABASE_SERVICE_ROLE_KEY before running upload (or pass --verify-only).');
      process.exit(1);
    }
    await ensureBucketExists();
    console.log(`[IDEMO SERBIA CDN] Uploading ${items.length} WebP assets (zero recompression, immutable 1y cache)...`);
    const uploadResults = await runPool(items, uploadOne);
    const failedUploads = uploadResults.filter((r) => !r.ok);
    if (failedUploads.length > 0) {
      console.error(`[IDEMO SERBIA CDN] FAILED UPLOADS (${failedUploads.length}):`);
      for (const f of failedUploads.slice(0, 15)) {
        console.error(`  - ${f.storageKey}: ${f.error}`);
      }
      process.exit(1);
    }
    console.log(`[IDEMO SERBIA CDN] Uploaded ${uploadResults.length}/${items.length} files (${totalMB} MB).`);
  }

  console.log(`[IDEMO SERBIA CDN] Verifying public HTTP 200 + byte length for ${items.length} files...`);
  const verifyResults = await runPool(items, verifyOne);
  const failedVerify = verifyResults.filter((r) => !r.ok);
  console.log(`[IDEMO SERBIA CDN] Verified: ${items.length - failedVerify.length}/${items.length} OK`);
  if (failedVerify.length > 0) {
    console.error(`[IDEMO SERBIA CDN] MISSING / INVALID (${failedVerify.length}):`);
    for (const f of failedVerify.slice(0, 15)) {
      console.error(
        `  - ${f.storageKey}: status=${f.status} type=${f.contentType || 'n/a'} bytes=${f.contentLength}/${f.expectedBytes}`
      );
    }
    process.exit(1);
  }
  console.log(`[IDEMO SERBIA CDN] ALL ${items.length} SERBIA CURATED IMAGES LIVE AND VERIFIED ON SUPABASE STORAGE.`);
}

main().catch((err) => {
  console.error('[IDEMO SERBIA CDN] Fatal error:', err);
  process.exit(1);
});
