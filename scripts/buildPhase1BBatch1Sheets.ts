#!/usr/bin/env npx tsx
/**
 * IDEMO SERBIA — PHASE 1B (BATCH 1) DEDUPLICATED VISUAL CONTACT SHEET BUILDER
 * Reuses docs/audits/phase1a/serbia_media_phase1a_data.json (zero re-scanning).
 * Downloads unique Batch 1 assets to /tmp and stitches compact labeled visual
 * contact sheets via ImageMagick for quota-efficient human/editorial visual review.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT_DIR = process.cwd();
const PHASE1A_JSON = path.join(ROOT_DIR, 'docs', 'audits', 'phase1a', 'serbia_media_phase1a_data.json');
const OUT_DIR = path.join(ROOT_DIR, 'docs', 'audits', 'phase1b');
const SHEETS_DIR = path.join(OUT_DIR, 'sheets');
const TMP_DIR = '/tmp/idemo_phase1b_batch1_thumbs';

const PRIORITY_17 = new Set([
  '119', '148', '116', '114', '111',
  'G-05', 'G-06', 'G-07', 'G-08', 'G-10',
  'PKG-028', '134', '137', '133', '141', '154', '35',
]);
const EXTRA_RECS = new Set(['106', '36', 'G-03']);
const BENCHMARK_MIS = new Set(['mis-mackat-prsuta', 'mis-sumadija-rakia']);

interface Phase1AEntry {
  surface: string;
  id: string;
  title: string;
  category: string;
  location: string;
  resolvedFilename: string;
  resolvedUrl: string;
  width: number | null;
  height: number | null;
  aspectRatio: number | null;
  exploreShareCount: number;
  sharedWithExploreIds: string[];
  evidenceStatus: string;
  assessment: string;
  anomalies: string[];
}

interface UniqueAssetGroup {
  tileIndex: number;
  sheetGroup: 'A_MISMATCHES_CLINICS' | 'B_WELCOME_SEASONAL_BENCHMARKS';
  filename: string;
  resolvedUrl: string;
  width: number | null;
  height: number | null;
  items: Array<{ id: string; title: string; surface: string; category: string; bucket: string }>;
}

async function fetchToFile(url: string, dest: string): Promise<void> {
  if (url.startsWith('/')) {
    const cleanRel = url.split('?')[0].replace(/^\/+/, '');
    const src = path.join(ROOT_DIR, 'public', cleanRel);
    fs.copyFileSync(src, dest);
    return;
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(dest, buf);
}

async function main() {
  const data = JSON.parse(fs.readFileSync(PHASE1A_JSON, 'utf8'));
  const entries: Phase1AEntry[] = data.entries;

  const batch1Items: Array<{ entry: Phase1AEntry; bucket: string; sheetGroup: 'A_MISMATCHES_CLINICS' | 'B_WELCOME_SEASONAL_BENCHMARKS' }> = [];

  for (const e of entries) {
    if (e.surface === 'Explore / Recommendation' && PRIORITY_17.has(e.id)) {
      batch1Items.push({ entry: e, bucket: 'PRIORITY_17', sheetGroup: 'A_MISMATCHES_CLINICS' });
    } else if (e.surface === 'Explore / Recommendation' && e.id === '106') {
      batch1Items.push({ entry: e, bucket: 'REC_106_ROSOMACA', sheetGroup: 'A_MISMATCHES_CLINICS' });
    } else if (e.surface === 'Explore / Recommendation' && EXTRA_RECS.has(e.id)) {
      batch1Items.push({ entry: e, bucket: 'KOVACICA_CROSSCHECK', sheetGroup: 'A_MISMATCHES_CLINICS' });
    } else if (e.surface === 'Explore / Recommendation' && e.id.startsWith('med-clinic-')) {
      batch1Items.push({ entry: e, bucket: 'MEDICAL_CLINICS', sheetGroup: 'A_MISMATCHES_CLINICS' });
    } else if (e.surface === 'Welcome / Home') {
      batch1Items.push({ entry: e, bucket: 'WELCOME_HOME', sheetGroup: 'B_WELCOME_SEASONAL_BENCHMARKS' });
    } else if (e.surface === 'Seasonal Highlight') {
      batch1Items.push({ entry: e, bucket: 'SEASONAL', sheetGroup: 'B_WELCOME_SEASONAL_BENCHMARKS' });
    } else if (e.surface === 'Made in Serbia' && BENCHMARK_MIS.has(e.id)) {
      batch1Items.push({ entry: e, bucket: 'BENCHMARK_REF', sheetGroup: 'B_WELCOME_SEASONAL_BENCHMARKS' });
    }
  }

  // Deduplicate by resolvedUrl
  const uniqueMap = new Map<string, UniqueAssetGroup>();
  for (const item of batch1Items) {
    const key = item.entry.resolvedUrl;
    if (!uniqueMap.has(key)) {
      uniqueMap.set(key, {
        tileIndex: 0,
        sheetGroup: item.sheetGroup,
        filename: item.entry.resolvedFilename,
        resolvedUrl: item.entry.resolvedUrl,
        width: item.entry.width,
        height: item.entry.height,
        items: [],
      });
    }
    const grp = uniqueMap.get(key)!;
    // If an asset is in both A and B, keep it in A so mismatches stay grouped
    if (item.sheetGroup === 'A_MISMATCHES_CLINICS') grp.sheetGroup = 'A_MISMATCHES_CLINICS';
    grp.items.push({
      id: item.entry.id,
      title: item.entry.title,
      surface: item.entry.surface,
      category: item.entry.category,
      bucket: item.bucket,
    });
  }

  const groupA = Array.from(uniqueMap.values()).filter((g) => g.sheetGroup === 'A_MISMATCHES_CLINICS');
  const groupB = Array.from(uniqueMap.values()).filter((g) => g.sheetGroup === 'B_WELCOME_SEASONAL_BENCHMARKS');
  const ordered = [...groupA, ...groupB];
  ordered.forEach((g, idx) => {
    g.tileIndex = idx + 1;
  });

  console.log(`Batch 1 total assignments: ${batch1Items.length} -> Deduplicated unique assets: ${ordered.length} (Sheet A: ${groupA.length}, Sheet B: ${groupB.length})`);

  fs.mkdirSync(SHEETS_DIR, { recursive: true });
  fs.mkdirSync(TMP_DIR, { recursive: true });

  // Download unique assets concurrently (8 at a time)
  let ptr = 0;
  async function worker() {
    while (ptr < ordered.length) {
      const g = ordered[ptr++];
      const ext = path.extname(g.filename) || '.webp';
      const rawPath = path.join(TMP_DIR, `raw_${String(g.tileIndex).padStart(2, '0')}${ext}`);
      const tilePath = path.join(TMP_DIR, `tile_${String(g.tileIndex).padStart(2, '0')}.png`);
      await fetchToFile(g.resolvedUrl, rawPath);
      const idsShort = g.items.map((i) => i.id.replace('SEASONAL-', 'S:').replace('WELCOME-HERO-', 'W:')).slice(0, 4).join(',');
      const labelTop = `#${String(g.tileIndex).padStart(2, '0')} [${idsShort}]`;
      const labelBot = g.filename.replace(/_\d{10,}\.\w+$/, '').slice(0, 34);

      // Render crisp 360x240 tile with 360x196 image + 44px bottom caption bar
      const FONT_BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
      const FONT_REG = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';
      execFileSync('convert', [
        rawPath,
        '-auto-orient',
        '-resize', '360x196^',
        '-gravity', 'center',
        '-extent', '360x196',
        '-background', '#1D1F19',
        '-gravity', 'south',
        '-splice', '0x44',
        '-font', FONT_BOLD,
        '-fill', '#FFFFFF',
        '-pointsize', '14',
        '-annotate', '+0+22', labelTop,
        '-font', FONT_REG,
        '-fill', '#D6D3C9',
        '-pointsize', '12',
        '-annotate', '+0+6', labelBot,
        tilePath,
      ]);
    }
  }
  await Promise.all(Array.from({ length: 8 }, () => worker()));

  const buildMontage = (groups: UniqueAssetGroup[], outName: string, cols = 4) => {
    const tiles = groups.map((g) => path.join(TMP_DIR, `tile_${String(g.tileIndex).padStart(2, '0')}.png`));
    const outPath = path.join(SHEETS_DIR, outName);
    execFileSync('montage', [
      ...tiles,
      '-tile', `${cols}x`,
      '-geometry', '360x240+6+6',
      '-background', '#FAF9F5',
      outPath,
    ]);
    const sizeKB = Math.round(fs.statSync(outPath).size / 1024);
    console.log(`Built ${outName}: ${groups.length} tiles (${sizeKB} KB)`);
  };

  const midA = Math.ceil(groupA.length / 2);
  buildMontage(groupA.slice(0, midA), 'batch1_sheet_a1_mismatches_clinics.png', 4);
  buildMontage(groupA.slice(midA), 'batch1_sheet_a2_mismatches_clinics.png', 4);
  buildMontage(groupB, 'batch1_sheet_b_welcome_seasonal_benchmarks.png', 4);

  const manifestPath = path.join(OUT_DIR, 'batch1_dedup_manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify({ totalAssignments: batch1Items.length, uniqueAssets: ordered.length, groups: ordered }, null, 2), 'utf8');

  console.log('\n--- BATCH 1 DEDUPLICATED TILE INDEX ---');
  for (const g of ordered) {
    console.log(
      `#${String(g.tileIndex).padStart(2, '0')} [${g.sheetGroup === 'A_MISMATCHES_CLINICS' ? 'A' : 'B'}] ${g.filename} (${g.width}x${g.height}) -> ${g.items.map((i) => `${i.id}(${i.bucket})`).join(', ')}`
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
