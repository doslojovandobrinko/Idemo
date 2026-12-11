#!/usr/bin/env node
/**
 * IDEMO Multi-Country & Artisan Image Uploader & Verifier -> Supabase Storage (`idemo-public-assets`)
 *
 * Uploads all canonical multi-country (ME/HR/HU), Country Selector, and Made-in-Serbia/ME/HR/HU
 * images from `public/` to Supabase Storage bucket `idemo-public-assets` without compression
 * or quality loss, using immutable 1-year CDN caching (identical to Serbia's 153 baseline images).
 *
 * Storage Key Mapping in `idemo-public-assets`:
 *   public/assets/countries/<relPath>          -> countries/<relPath>
 *   public/media/made-in-serbia/<file>         -> media/made-in-serbia/<file>
 *   public/media/made-in-montenegro/<file>     -> media/made-in-montenegro/<file>
 *   public/media/made-in-croatia/<file>        -> media/made-in-croatia/<file>
 *   public/media/made-in-hungary/<file>        -> media/made-in-hungary/<file>
 *
 * Usage:
 *   1) Upload + verify all local multi-country & artisan images:
 *      SUPABASE_SERVICE_ROLE_KEY="eyJ..." node scripts/upload_country_and_artisan_assets_to_supabase.mjs
 *
 *   2) Verify only (public HTTP 200 + byte-length check, no key required):
 *      node scripts/upload_country_and_artisan_assets_to_supabase.mjs --verify-only
 *
 * Optional env vars:
 *   SUPABASE_URL     (default: https://xapjtuvhrncxdlgqhckc.supabase.co)
 *   SUPABASE_BUCKET  (default: idemo-public-assets)
 */

import fs from 'fs';
import path from 'path';

const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://xapjtuvhrncxdlgqhckc.supabase.co').replace(/\/+$/, '');
const BUCKET = process.env.SUPABASE_BUCKET || 'idemo-public-assets';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const VERIFY_ONLY = process.argv.includes('--verify-only');
const CONCURRENCY = 6;
const MAX_RETRIES = 3;

const MIME_MAP = {
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

const SOURCE_GROUPS = [
  {
    label: 'countries',
    localDir: path.join(process.cwd(), 'public', 'assets', 'countries'),
    storagePrefix: 'countries',
  },
  {
    label: 'made-in-serbia',
    localDir: path.join(process.cwd(), 'public', 'media', 'made-in-serbia'),
    storagePrefix: 'media/made-in-serbia',
  },
  {
    label: 'made-in-montenegro',
    localDir: path.join(process.cwd(), 'public', 'media', 'made-in-montenegro'),
    storagePrefix: 'media/made-in-montenegro',
  },
  {
    label: 'made-in-croatia',
    localDir: path.join(process.cwd(), 'public', 'media', 'made-in-croatia'),
    storagePrefix: 'media/made-in-croatia',
  },
  {
    label: 'made-in-hungary',
    localDir: path.join(process.cwd(), 'public', 'media', 'made-in-hungary'),
    storagePrefix: 'media/made-in-hungary',
  },
];

function getMimeType(filename) {
  const ext = path.extname(filename).toLowerCase();
  return MIME_MAP[ext] || null;
}

function collectGroupFiles(baseDir, storagePrefix, relPrefix = '') {
  if (!fs.existsSync(baseDir)) {
    return [];
  }
  const collected = [];
  for (const entry of fs.readdirSync(baseDir, { withFileTypes: true })) {
    const fullPath = path.join(baseDir, entry.name);
    const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      collected.push(...collectGroupFiles(fullPath, storagePrefix, relPath));
    } else if (entry.isFile() && fs.statSync(fullPath).size > 0 && getMimeType(entry.name)) {
      collected.push({
        fullPath,
        storageKey: `${storagePrefix}/${relPath}`,
        bytes: fs.statSync(fullPath).size,
        contentType: getMimeType(entry.name),
      });
    }
  }
  return collected.sort((a, b) => a.storageKey.localeCompare(b.storageKey));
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
    console.log(`[BUCKET] Verified existing bucket: ${BUCKET}`);
    return;
  }
  console.log(`[BUCKET] Creating public bucket: ${BUCKET}...`);
  const createRes = await fetch(`${SUPABASE_URL}/storage/v1/bucket`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${SERVICE_KEY}`,
      apikey: SERVICE_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      id: BUCKET,
      name: BUCKET,
      public: true,
      file_size_limit: 15728640,
      allowed_mime_types: ['image/webp', 'image/jpeg', 'image/png', 'image/svg+xml'],
    }),
  });
  if (!createRes.ok) {
    const body = await createRes.text();
    throw new Error(`Failed to create bucket (${createRes.status}): ${body}`);
  }
  console.log(`[BUCKET] Created public bucket: ${BUCKET}`);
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
      ok,
      status: res.status,
      contentType,
      expectedBytes: item.bytes,
      contentLength,
    };
  } catch (err) {
    return { storageKey: item.storageKey, ok: false, status: 0, error: err?.message || String(err) };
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
  const allItems = [];
  for (const group of SOURCE_GROUPS) {
    const groupItems = collectGroupFiles(group.localDir, group.storagePrefix);
    const groupMB = (groupItems.reduce((s, i) => s + i.bytes, 0) / 1048576).toFixed(2);
    console.log(`[IDEMO CDN] Group "${group.label}": ${groupItems.length} files (${groupMB} MB)`);
    allItems.push(...groupItems);
  }

  const totalMB = (allItems.reduce((s, i) => s + i.bytes, 0) / 1048576).toFixed(2);
  console.log(`[IDEMO CDN] Target: ${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/`);
  console.log(`[IDEMO CDN] Total multi-country & artisan images: ${allItems.length} (${totalMB} MB)`);

  if (allItems.length === 0) {
    console.error('[IDEMO CDN] ERROR: No local images found to upload/verify.');
    process.exit(1);
  }

  if (!VERIFY_ONLY) {
    if (!SERVICE_KEY) {
      console.error('ERROR: Set SUPABASE_SERVICE_ROLE_KEY before running upload (or pass --verify-only).');
      process.exit(1);
    }
    await ensureBucketExists();
    console.log(`[IDEMO CDN] Uploading ${allItems.length} original files (zero compression)...`);
    const uploadResults = await runPool(allItems, uploadOne);
    const failedUploads = uploadResults.filter((r) => !r.ok);
    if (failedUploads.length > 0) {
      console.error(`[IDEMO CDN] FAILED UPLOADS (${failedUploads.length}):`);
      for (const f of failedUploads.slice(0, 15)) {
        console.error(`  - ${f.storageKey}: ${f.error}`);
      }
      process.exit(1);
    }
    console.log(`[IDEMO CDN] Uploaded ${uploadResults.length}/${allItems.length} files (${totalMB} MB).`);
  }

  console.log(`[IDEMO CDN] Verifying public HTTP 200 + byte length for ${allItems.length} files...`);
  const verifyResults = await runPool(allItems, verifyOne);
  const failedVerify = verifyResults.filter((r) => !r.ok);
  console.log(`[IDEMO CDN] Verified: ${allItems.length - failedVerify.length}/${allItems.length} OK`);
  if (failedVerify.length > 0) {
    console.error(`[IDEMO CDN] MISSING / INVALID (${failedVerify.length}):`);
    for (const f of failedVerify.slice(0, 15)) {
      console.error(
        `  - ${f.storageKey}: status=${f.status} type=${f.contentType || 'n/a'} bytes=${f.contentLength}/${f.expectedBytes}`
      );
    }
    process.exit(1);
  }
  console.log(`[IDEMO CDN] ALL ${allItems.length} MULTI-COUNTRY & ARTISAN IMAGES LIVE AND VERIFIED ON SUPABASE STORAGE.`);
}

main().catch((err) => {
  console.error('[IDEMO CDN] Fatal error:', err);
  process.exit(1);
});
