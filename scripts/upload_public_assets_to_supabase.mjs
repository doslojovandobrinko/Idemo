#!/usr/bin/env node
/**
 * IDEMO Canonical Image Uploader & Verifier -> Supabase Storage (`idemo-public-assets`)
 *
 * Usage:
 *   1) Upload + verify all images in public/assets/images/:
 *      SUPABASE_SERVICE_ROLE_KEY="eyJ..." node scripts/upload_public_assets_to_supabase.mjs
 *
 *   2) Verify only (public read check, no key required):
 *      node scripts/upload_public_assets_to_supabase.mjs --verify-only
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
const IMAGES_DIR = path.join(process.cwd(), 'public', 'assets', 'images');
const CONCURRENCY = 6;
const MAX_RETRIES = 3;

const MIME_MAP = {
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

function getMimeType(filename) {
  const ext = path.extname(filename).toLowerCase();
  return MIME_MAP[ext] || null;
}

function listCanonicalImages(baseDir = IMAGES_DIR, relPrefix = '') {
  if (!fs.existsSync(baseDir)) {
    throw new Error(`Images directory not found: ${baseDir}`);
  }
  const collected = [];
  for (const entry of fs.readdirSync(baseDir, { withFileTypes: true })) {
    const fullPath = path.join(baseDir, entry.name);
    const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      collected.push(...listCanonicalImages(fullPath, relPath));
    } else if (entry.isFile() && fs.statSync(fullPath).size > 0 && getMimeType(entry.name)) {
      collected.push(relPath);
    }
  }
  return collected.sort();
}

function encodeStoragePath(relPath) {
  return relPath.split('/').map(encodeURIComponent).join('/');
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

async function uploadOne(relPath) {
  const fullPath = path.join(IMAGES_DIR, relPath);
  const buffer = fs.readFileSync(fullPath);
  const contentType = getMimeType(relPath);
  const encodedPath = encodeStoragePath(relPath);
  const url = `${SUPABASE_URL}/storage/v1/object/${BUCKET}/${encodedPath}`;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${SERVICE_KEY}`,
          apikey: SERVICE_KEY,
          'Content-Type': contentType,
          'cache-control': 'public, max-age=31536000, immutable',
          'x-upsert': 'true',
        },
        body: buffer,
      });
      if (res.ok) {
        return { filename: relPath, ok: true, bytes: buffer.length };
      }
      const errText = await res.text();
      if (attempt === MAX_RETRIES) {
        return { filename: relPath, ok: false, error: `HTTP ${res.status}: ${errText}` };
      }
    } catch (err) {
      if (attempt === MAX_RETRIES) {
        return { filename: relPath, ok: false, error: err?.message || String(err) };
      }
    }
    await new Promise((r) => setTimeout(r, attempt * 600));
  }
}

async function verifyOne(relPath) {
  const fullPath = path.join(IMAGES_DIR, relPath);
  const expectedBytes = fs.statSync(fullPath).size;
  const encodedPath = encodeStoragePath(relPath);
  const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${encodedPath}`;

  try {
    const res = await fetch(publicUrl, { method: 'HEAD' });
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const contentLength = Number(res.headers.get('content-length') || 0);
    const ok = res.status === 200 && contentType.startsWith('image/') && (contentLength === 0 || contentLength === expectedBytes);
    return {
      filename: relPath,
      ok,
      status: res.status,
      contentType,
      expectedBytes,
      contentLength,
    };
  } catch (err) {
    return { filename: relPath, ok: false, status: 0, error: err?.message || String(err) };
  }
}

async function runPool(items, worker) {
  const results = [];
  let cursor = 0;
  async function next() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
      if ((idx + 1) % 25 === 0 || idx + 1 === items.length) {
        console.log(`  Progress: ${idx + 1}/${items.length}`);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, next));
  return results;
}

async function main() {
  const files = listCanonicalImages();
  console.log(`[IDEMO CDN] Target: ${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/`);
  console.log(`[IDEMO CDN] Canonical local images found: ${files.length}`);

  if (!VERIFY_ONLY) {
    if (!SERVICE_KEY) {
      console.error('ERROR: Set SUPABASE_SERVICE_ROLE_KEY before running upload (or pass --verify-only).');
      process.exit(1);
    }
    await ensureBucketExists();
    console.log(`[IDEMO CDN] Uploading ${files.length} original files (zero compression)...`);
    const uploadResults = await runPool(files, uploadOne);
    const failedUploads = uploadResults.filter((r) => !r.ok);
    if (failedUploads.length > 0) {
      console.error(`[IDEMO CDN] FAILED UPLOADS (${failedUploads.length}):`);
      for (const f of failedUploads.slice(0, 15)) {
        console.error(`  - ${f.filename}: ${f.error}`);
      }
      process.exit(1);
    }
    const totalMB = (uploadResults.reduce((sum, r) => sum + (r.bytes || 0), 0) / 1048576).toFixed(2);
    console.log(`[IDEMO CDN] Uploaded ${uploadResults.length}/${files.length} files (${totalMB} MB).`);
  }

  console.log(`[IDEMO CDN] Verifying public HTTP 200 + byte length for ${files.length} files...`);
  const verifyResults = await runPool(files, verifyOne);
  const failedVerify = verifyResults.filter((r) => !r.ok);
  console.log(`[IDEMO CDN] Verified: ${files.length - failedVerify.length}/${files.length} OK`);
  if (failedVerify.length > 0) {
    console.error(`[IDEMO CDN] MISSING / INVALID (${failedVerify.length}):`);
    for (const f of failedVerify.slice(0, 10)) {
      console.error(`  - ${f.filename}: status=${f.status} type=${f.contentType || 'n/a'} bytes=${f.contentLength}/${f.expectedBytes}`);
    }
    process.exit(1);
  }
  console.log('[IDEMO CDN] ALL CANONICAL IMAGES LIVE AND VERIFIED ON SUPABASE STORAGE.');
}

main().catch((err) => {
  console.error('[IDEMO CDN] Fatal error:', err);
  process.exit(1);
});
