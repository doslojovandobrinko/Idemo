/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Batch 1A + Batch 2 — HTTP Compression, Service Worker Optimisation &
 * Traveller's Companion Offline Hardening Verification Suite
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

function runTest(id: string, name: string, fn: () => void) {
  fn();
  console.log(`PASS [${id}] ${name}`);
}

const distSw = read('dist/sw.js');
const distHtml = read('dist/index.html');
const companionTsx = read('src/components/travellersCompanion/TravellersCompanion.tsx');
const companionReaderTsx = read('src/components/travellersCompanion/TravellersCompanionReader.tsx');
const screenshotFrameTsx = read('src/components/partnerAtelier/handbook/HandbookScreenshotFrame.tsx');

runTest(
  'B1A-01',
  'Production dist/ contains Brotli (.br) and Gzip (.gz) precompressed siblings for textual assets only, never images/videos/fonts',
  () => {
    assert.ok(fs.existsSync(path.join(distDir, 'index.html.br')), 'dist/index.html.br missing');
    assert.ok(fs.existsSync(path.join(distDir, 'index.html.gz')), 'dist/index.html.gz missing');
    assert.ok(fs.existsSync(path.join(distDir, 'sw.js.br')), 'dist/sw.js.br missing');
    assert.ok(fs.existsSync(path.join(distDir, 'sw.js.gz')), 'dist/sw.js.gz missing');

    // Verify main entry JS & CSS from dist/index.html are precompressed and strictly smaller
    const entryMatches = [...distHtml.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/gi)].map((m) => m[1]);
    assert.ok(entryMatches.length >= 2, 'Expected entry JS and CSS in dist/index.html');
    for (const relUrl of entryMatches) {
      const abs = path.join(distDir, relUrl.replace(/^\//, ''));
      const rawSize = fs.statSync(abs).size;
      const brSize = fs.statSync(`${abs}.br`).size;
      const gzSize = fs.statSync(`${abs}.gz`).size;
      assert.ok(brSize < rawSize, `${relUrl}.br (${brSize}) must be smaller than raw (${rawSize})`);
      assert.ok(gzSize < rawSize, `${relUrl}.gz (${gzSize}) must be smaller than raw (${rawSize})`);
    }

    // Binary/already-compressed formats must NEVER be precompressed
    assert.ok(!fs.existsSync(path.join(distDir, 'idemo_hero_custom.png.br')), 'PNG must never be precompressed');
    assert.ok(!fs.existsSync(path.join(distDir, 'idemo_hero_custom.png.gz')), 'PNG must never be precompressed');

    const checkNoBinaryCompressed = (dir: string) => {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) checkNoBinaryCompressed(full);
        else if (/\.(png|jpg|jpeg|webp|mp4|woff2|ico)\.(br|gz)$/i.test(entry.name)) {
          assert.fail(`Precompressed binary asset must not exist: ${full}`);
        }
      }
    };
    checkNoBinaryCompressed(distDir);
  }
);

runTest(
  'B2-01',
  'dist/sw.js eliminates duplicate /idemo_hero_custom.png download and separates persistent ASSET_CACHE from build-pinned STATIC_CACHE',
  () => {
    const precacheMatch = distSw.match(/const INJECTED_PRECACHE_ASSETS = (\[[\s\S]*?\]);/);
    assert.ok(precacheMatch, 'INJECTED_PRECACHE_ASSETS array missing from dist/sw.js');
    const precacheList: string[] = JSON.parse(precacheMatch[1]);

    // No duplicate bare hero PNG in precache list
    assert.ok(!precacheList.includes('/idemo_hero_custom.png'), 'Bare duplicate /idemo_hero_custom.png must not be in PRECACHE_ASSETS');
    assert.match(distSw, /const INJECTED_HERO_ASSET = "\/idemo_hero_custom\.png\?v=2";/);

    // Essential visitor assets MUST be present
    assert.ok(precacheList.includes('/'), 'Root shell / missing');
    assert.ok(precacheList.includes('/index.html'), '/index.html missing');
    assert.ok(precacheList.some((u) => /^\/assets\/index-[^.]+\.js$/.test(u)), 'Entry JS missing');
    assert.ok(precacheList.some((u) => /^\/assets\/index-[^.]+\.css$/.test(u)), 'Entry CSS missing');
    assert.ok(precacheList.some((u) => /^\/assets\/PlanCard-/.test(u)), 'PlanCard offline chunk missing');
    assert.ok(precacheList.some((u) => /^\/assets\/ProfileScreen-/.test(u)), 'ProfileScreen offline chunk missing');
    assert.ok(precacheList.some((u) => /^\/assets\/TravellersCompanionReader-/.test(u)), 'TravellersCompanionReader offline chunk missing');

    // Non-essential heavy admin/partner/export chunks MUST NOT be eagerly precached on install
    // (Note: draft_expansion is a static ES import of the bundled Serbia offline dataset ~29 KB Brotli, so closure retains it.)
    const forbiddenPrefixes = [
      '/assets/IdemoStudio-',
      '/assets/PartnersScreen-',
      '/assets/jspdf',
      '/assets/html2canvas',
      '/assets/QRScanner-',
      '/assets/PartnerHandbookReader-',
    ];
    for (const prefix of forbiddenPrefixes) {
      assert.ok(
        !precacheList.some((u) => u.startsWith(prefix)),
        `Non-essential chunk must not be eagerly precached: ${prefix}`
      );
    }

    // Persistent ASSET_CACHE & build-pinned STATIC_CACHE & zero 4000ms Network-First wait
    assert.match(distSw, /const ASSET_CACHE = 'idemo-assets-v1';/);
    assert.doesNotMatch(distSw, /fetchWithTimeout\(event\.request, 4000\)/);
    assert.match(distSw, /hasPrivateAuthHeaders/);
  }
);

runTest(
  'B2-02',
  'TravellersCompanion includes offline ErrorBoundary, active-language-only screenshot warming, and graceful offline screenshot fallback',
  () => {
    assert.match(companionTsx, /class CompanionOfflineErrorBoundary/);
    assert.match(companionTsx, /travellers-companion-offline-fallback/);
    assert.match(companionReaderTsx, /WARM_COMPANION_ASSETS/);
    assert.match(companionReaderTsx, /for \(const pid of COMPANION_INSTRUCTIONAL_PAGES\)/);
    assert.match(screenshotFrameTsx, /handbook-screenshot-offline-fallback-/);
    assert.match(screenshotFrameTsx, /onError=\{\(\) => setImgFailed\(true\)\}/);
  }
);

console.log('ALL 3 BATCH 1A + BATCH 2 STRUCTURE TESTS PASSED.');
