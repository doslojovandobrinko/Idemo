import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  LAST_KNOWN_RECOMMENDATIONS_STORAGE_KEY,
  loadRecommendations,
  persistCachedRecommendationsSnapshot,
  readCachedRecommendationsSnapshot,
} from '../lib/recommendationsLoader';
import { safeStorage } from '../lib/safeStorage';
import { INITIAL_RECOMMENDATIONS } from '../data/recommendations/serbia';

function walkFiles(dir: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

async function runTests() {
  const results: Array<{ name: string; pass: boolean; detail: string }> = [];

  const test = async (name: string, fn: () => void | Promise<void>) => {
    try {
      await fn();
      results.push({ name, pass: true, detail: 'PASS' });
      console.log(`PASS: ${name}`);
    } catch (err: any) {
      results.push({ name, pass: false, detail: err?.message || String(err) });
      console.error(`FAIL: ${name} -> ${err?.message || String(err)}`);
    }
  };

  // Seed a mock saved plan to confirm offline cache operations never mutate idemo_schedule
  const sampleSavedPlan = [
    {
      ...INITIAL_RECOMMENDATIONS[0],
      scheduledDate: '2027-06-15',
    },
  ];
  safeStorage.setItem('idemo_schedule', JSON.stringify(sampleSavedPlan));
  safeStorage.removeItem(LAST_KNOWN_RECOMMENDATIONS_STORAGE_KEY);

  await test('Offline cold start without prior live snapshot falls back to active Serbia package', async () => {
    const originalNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', {
      value: { onLine: false },
      configurable: true,
    });
    try {
      const res = await loadRecommendations();
      assert.ok(Array.isArray(res.data) && res.data.length > 0, 'Expected non-empty Serbia package fallback');
      assert.equal(res.isLive, false);
    } finally {
      if (originalNav) {
        Object.defineProperty(globalThis, 'navigator', originalNav);
      } else {
        delete (globalThis as any).navigator;
      }
    }
  });

  await test('Persisted live snapshot is returned offline and preserved when empty refresh fails', async () => {
    const sampleLiveSnapshot = INITIAL_RECOMMENDATIONS.slice(0, 3).map((rec, idx) => ({
      ...rec,
      title: `${rec.title} [Synced #${idx + 1}]`,
    }));

    const persisted = persistCachedRecommendationsSnapshot(sampleLiveSnapshot);
    assert.equal(persisted, true, 'Expected valid snapshot to persist');

    // Simulate failed/empty refresh attempt
    const emptyPersisted = persistCachedRecommendationsSnapshot([]);
    assert.equal(emptyPersisted, false, 'Empty refresh must not overwrite working snapshot');

    const hydrated = readCachedRecommendationsSnapshot();
    assert.ok(hydrated && hydrated.length === 3, 'Expected 3 hydrated cached recommendations');
    assert.ok(hydrated[0].title.includes('[Synced #1]'), 'Expected last working synced snapshot preserved');

    const originalNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', {
      value: { onLine: false },
      configurable: true,
    });
    try {
      const offlineRes = await loadRecommendations();
      assert.ok(offlineRes.data && offlineRes.data.length === 3);
      assert.equal(offlineRes.fromLocalCache, true);
      assert.ok(offlineRes.data[0].title.includes('[Synced #1]'));
    } finally {
      if (originalNav) {
        Object.defineProperty(globalThis, 'navigator', originalNav);
      } else {
        delete (globalThis as any).navigator;
      }
    }

    // Confirm saved plan remained completely untouched
    const savedPlanAfter = JSON.parse(safeStorage.getItem('idemo_schedule') || '[]');
    assert.equal(savedPlanAfter.length, 1);
    assert.equal(savedPlanAfter[0].id, sampleSavedPlan[0].id);
    assert.equal(savedPlanAfter[0].scheduledDate, '2027-06-15');
  });

  await test('Production dist/sw.js contains build-injected JS/CSS precache assets and offline setup copy', () => {
    const distSwPath = path.join(process.cwd(), 'dist', 'sw.js');
    assert.ok(fs.existsSync(distSwPath), 'dist/sw.js must exist after npm run build');
    const swContent = fs.readFileSync(distSwPath, 'utf8');

    assert.equal(swContent.includes('__IDEMO_BUILD_HASH__'), false, 'Build hash placeholder must be replaced');
    assert.equal(swContent.includes('__IDEMO_PRECACHE_ASSETS__'), false, 'Precache assets placeholder must be replaced');
    assert.ok(/const BUILD_HASH = "[a-f0-9]{10}";/.test(swContent), 'BUILD_HASH must be a 10-char hex hash');
    assert.ok(swContent.includes("BUILD_HASH.startsWith('__')"), 'CACHE_VERSION check must not collide with placeholder replacement');
    assert.ok(swContent.includes('/assets/index-'), 'Main index JS/CSS chunk must be precached');
    assert.ok(swContent.includes('PlanCard-'), 'Lazy PlanCard chunk must be precached for offline saved plans');
    assert.ok(swContent.includes('Connect once to get IDEMO ready for offline use.'), 'Required first-launch offline copy must exist in SW');
    assert.ok(swContent.includes('if (requestUrl.origin !== self.location.origin)'), 'Cross-origin API requests must be bypassed by SW');
  });

  await test('Production dist/manifest.json and dist/index.html are valid for offline iOS PWA startup', () => {
    const manifestPath = path.join(process.cwd(), 'dist', 'manifest.json');
    const indexPath = path.join(process.cwd(), 'dist', 'index.html');
    assert.ok(fs.existsSync(manifestPath), 'dist/manifest.json must exist');
    assert.ok(fs.existsSync(indexPath), 'dist/index.html must exist');

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    assert.equal(manifest.id, '/');
    assert.equal(manifest.scope, '/');
    assert.equal(manifest.start_url, '/');
    assert.equal(JSON.stringify(manifest).includes('serbia_bre_suitcase'), false, 'Missing PNG icon must not be referenced');

    const html = fs.readFileSync(indexPath, 'utf8');
    assert.ok(html.includes('Connect once to get IDEMO ready for offline use.'), 'index.html offline boot notice must be present');
  });

  await test('Production dist/ bundle contains zero occurrences of Payment service error or Failed to get artefacts', () => {
    const distDir = path.join(process.cwd(), 'dist');
    assert.ok(fs.existsSync(distDir), 'dist/ must exist');
    const files = walkFiles(distDir).filter((f) => /\.(js|css|html|json|svg|txt|map)$/i.test(f));
    assert.ok(files.length > 0, 'Expected built files in dist/');

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      assert.equal(
        /Payment service error/i.test(content),
        false,
        `Found "Payment service error" in ${file}`
      );
      assert.equal(
        /Failed to get artefacts/i.test(content),
        false,
        `Found "Failed to get artefacts" in ${file}`
      );
    }
  });

  const failed = results.filter((r) => !r.pass);
  console.log(`\nSummary: ${results.length - failed.length}/${results.length} passed.`);
  if (failed.length > 0) {
    process.exit(1);
  }
}

runTests();
