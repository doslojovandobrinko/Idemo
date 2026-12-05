#!/usr/bin/env node
/**
 * IDEMO Onboarding MP4 Uploader & Verifier -> Supabase Storage (`idemo-public-assets/onboarding/`)
 *
 * Usage:
 *   1) Upload + verify all 3 onboarding MP4 videos from public/media/onboarding/:
 *      SUPABASE_SERVICE_ROLE_KEY="eyJ..." node scripts/upload_onboarding_videos_to_supabase.mjs
 *
 *   2) Verify only (public read check, no key required):
 *      node scripts/upload_onboarding_videos_to_supabase.mjs --verify-only
 *
 * Optional env vars:
 *   SUPABASE_URL     (default: https://xapjtuvhrncxdlgqhckc.supabase.co)
 *   SUPABASE_BUCKET  (default: idemo-public-assets)
 */

import fs from 'fs';
import path from 'path';

const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://xapjtuvhrncxdlgqhckc.supabase.co').replace(/\/+$/, '');
const BUCKET = process.env.SUPABASE_BUCKET || 'onboarding';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const VERIFY_ONLY = process.argv.includes('--verify-only');
const ONBOARDING_DIR = path.join(process.cwd(), 'public', 'media', 'onboarding');

const ONBOARDING_VIDEOS = [
  { filename: '01-discover.mp4', expectedBytes: 1674584 },
  { filename: '02-plan.mp4', expectedBytes: 1238651 },
  { filename: '03-connect.mp4', expectedBytes: 358657 },
];

async function uploadOne(filename) {
  const fullPath = path.join(ONBOARDING_DIR, filename);
  if (!fs.existsSync(fullPath)) {
    return { filename, ok: false, error: `Local file missing: ${fullPath}` };
  }
  const buffer = fs.readFileSync(fullPath);
  const url = `${SUPABASE_URL}/storage/v1/object/${BUCKET}/${encodeURIComponent(filename)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${SERVICE_KEY}`,
      apikey: SERVICE_KEY,
      'Content-Type': 'video/mp4',
      'cache-control': 'public, max-age=31536000, immutable',
      'x-upsert': 'true',
    },
    body: buffer,
  });

  if (!res.ok) {
    const errText = await res.text();
    return { filename, ok: false, error: `HTTP ${res.status}: ${errText}` };
  }

  return { filename, ok: true, bytes: buffer.length };
}

async function verifyOne(filename, fallbackExpectedBytes = 0) {
  const fullPath = path.join(ONBOARDING_DIR, filename);
  const expectedBytes = fs.existsSync(fullPath) ? fs.statSync(fullPath).size : fallbackExpectedBytes;
  const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${encodeURIComponent(filename)}`;

  try {
    const res = await fetch(publicUrl, { method: 'HEAD' });
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const contentLength = Number(res.headers.get('content-length') || 0);
    const acceptRanges = (res.headers.get('accept-ranges') || '').toLowerCase();
    const ok =
      res.status === 200 &&
      contentType.startsWith('video/mp4') &&
      (expectedBytes === 0 || contentLength === expectedBytes);

    return {
      filename,
      ok,
      status: res.status,
      contentType,
      acceptRanges,
      expectedBytes,
      contentLength,
      publicUrl,
    };
  } catch (err) {
    return { filename, ok: false, status: 0, error: err?.message || String(err), publicUrl };
  }
}

async function main() {
  console.log(`[IDEMO Onboarding CDN] Target: ${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/`);

  if (!VERIFY_ONLY) {
    if (!SERVICE_KEY) {
      console.error('ERROR: Set SUPABASE_SERVICE_ROLE_KEY before running upload (or pass --verify-only).');
      process.exit(1);
    }
    for (const { filename } of ONBOARDING_VIDEOS) {
      const result = await uploadOne(filename);
      if (!result.ok) {
        console.error(`[FAIL] Upload ${filename}: ${result.error}`);
        process.exit(1);
      }
      console.log(`[UPLOADED] ${filename} (${(result.bytes / 1024).toFixed(1)} KB)`);
    }
  }

  let allOk = true;
  for (const { filename, expectedBytes } of ONBOARDING_VIDEOS) {
    const res = await verifyOne(filename, expectedBytes);
    if (res.ok) {
      console.log(`[OK] ${filename} | HTTP ${res.status} | ${res.contentType} | ${res.contentLength} bytes | ranges=${res.acceptRanges || 'n/a'}`);
    } else {
      allOk = false;
      console.error(`[MISSING/INVALID] ${filename} | HTTP ${res.status} | ${res.contentType || res.error || 'n/a'} | bytes=${res.contentLength}/${res.expectedBytes}`);
    }
  }

  if (!allOk) {
    process.exit(1);
  }
  console.log('[IDEMO Onboarding CDN] ALL 3 ONBOARDING MP4 VIDEOS LIVE AND VERIFIED ON SUPABASE STORAGE.');
}

main().catch((err) => {
  console.error('[IDEMO Onboarding CDN] Fatal error:', err);
  process.exit(1);
});
