/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Option A P0 Emergency Release Pre-Release Verification Suite
 * Verifies:
 *  1. public/sw.js is verbatim restored v9 (no v10 / Batch 2 markers, exact placeholders)
 *  2. dist/sw.js contains full-asset v9 precache manifest including all 7 Companion locales & PartnerHandbookReader
 *  3. Batch 1A Brotli & Gzip sidecars exist in dist/ and are never listed in dist/sw.js precache manifest
 *  4. TravellersCompanionReader warms into idemo-images-v9 (never idemo-images-v10)
 *  5. Croatia Planner initial hub is zagreb_ban_jelacic (never new_belgrade)
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

function runTest(id: string, name: string, fn: () => void) {
  fn();
  console.log(`PASS [${id}] ${name}`);
}

const publicSw = read('public/sw.js');
const distSwPath = path.join(root, 'dist', 'sw.js');
assert.ok(fs.existsSync(distSwPath), 'dist/sw.js must exist — run npm run build first');
const distSw = fs.readFileSync(distSwPath, 'utf8');
const mainTsx = read('src/main.tsx');
const readerTsx = read('src/components/travellersCompanion/TravellersCompanionReader.tsx');
const composerTsx = read('src/components/TimeBoxedPlanComposer.tsx');

runTest('OPTA-01', 'public/sw.js is restored v9 with exact placeholders and zero v10 markers', () => {
  assert.match(publicSw, /const BUILD_HASH = '__IDEMO_BUILD_HASH__';/);
  assert.match(publicSw, /const INJECTED_PRECACHE_ASSETS = '__IDEMO_PRECACHE_ASSETS__';/);
  assert.match(publicSw, /idemo-static-\$\{CACHE_VERSION\}/);
  assert.match(publicSw, /idemo-images-v9/);
  assert.match(publicSw, /idemo-fonts-v9/);
  assert.doesNotMatch(publicSw, /v10|WARM_COMPANION_ASSETS|__IDEMO_HERO_ASSET__/);
  assert.match(mainTsx, /registration\.update\(\)\.catch/);
});

runTest('OPTA-02', 'dist/sw.js precaches full v9 asset set including all 7 Companion locales and PartnerHandbookReader', () => {
  const hashMatch = distSw.match(/^const BUILD_HASH = "([a-f0-9]{10})";/m);
  assert.ok(hashMatch, 'dist/sw.js must have a 10-char hex BUILD_HASH');
  const arrMatch = distSw.match(/^const INJECTED_PRECACHE_ASSETS = (\[.*\]);/m);
  assert.ok(arrMatch, 'dist/sw.js must have an injected INJECTED_PRECACHE_ASSETS JSON array');
  const assets: string[] = JSON.parse(arrMatch[1]);
  assert.ok(assets.length >= 40, `Expected full v9 precache list (>=40), got ${assets.length}`);

  assert.ok(assets.includes('/'), 'must precache /');
  assert.ok(assets.includes('/index.html'), 'must precache /index.html');
  assert.ok(assets.includes('/manifest.json'), 'must precache /manifest.json');
  assert.ok(assets.includes('/idemo_hero_custom.png?v=2'), 'must precache /idemo_hero_custom.png?v=2');
  assert.ok(!assets.includes('/idemo_hero_custom.png'), 'redundant bare /idemo_hero_custom.png must not be precached');
  assert.ok(assets.some((a) => /^\/assets\/TravellersCompanionReader-.*\.js$/.test(a)), 'must precache TravellersCompanionReader');
  assert.ok(assets.some((a) => /^\/assets\/PartnerHandbookReader-.*\.js$/.test(a)), 'must precache PartnerHandbookReader');
  assert.ok(assets.some((a) => /^\/assets\/PartnersScreen-.*\.js$/.test(a)), 'must precache PartnersScreen');

  for (const lang of ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh']) {
    const matches = assets.filter((a) => new RegExp(`^/assets/${lang}-[a-zA-Z0-9_-]+\\.js$`).test(a));
    assert.ok(matches.length >= 2, `Expected both Companion & Handbook locale chunks for "${lang}", got ${matches.length}`);
  }
});

runTest('OPTA-03', 'Batch 1A precompressed .br/.gz sidecars exist in dist/ and are excluded from dist/sw.js precache manifest', () => {
  assert.ok(fs.existsSync(path.join(root, 'dist', 'index.html.br')), 'dist/index.html.br missing');
  assert.ok(fs.existsSync(path.join(root, 'dist', 'index.html.gz')), 'dist/index.html.gz missing');
  const arrMatch = distSw.match(/^const INJECTED_PRECACHE_ASSETS = (\[.*\]);/m);
  const assets: string[] = JSON.parse(arrMatch![1]);
  assert.equal(assets.filter((a) => /\.(br|gz)$/i.test(a)).length, 0, 'Precompressed sidecars must never be precached');
});

runTest('OPTA-04', 'TravellersCompanionReader warms screenshots into idemo-images-v9 (compatible with v9 SW)', () => {
  assert.match(readerTsx, /caches\s*\.open\('idemo-images-v9'\)/);
  assert.doesNotMatch(readerTsx, /idemo-images-v10|WARM_COMPANION_ASSETS/);
});

runTest('OPTA-05', 'Croatia Planner initial hub is zagreb_ban_jelacic (never new_belgrade)', () => {
  assert.match(composerTsx, /croatia:\s*\{\s*hours:\s*4,\s*startHubId:\s*'zagreb_ban_jelacic'/);
});

console.log('ALL 5 OPTION A PRE-RELEASE VERIFICATION TESTS PASSED.');
