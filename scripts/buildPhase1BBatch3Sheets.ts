/**
 * IDEMO SERBIA — PHASE 1B (BATCH 3) DEDUPLICATION & CONTACT SHEET BUILDER
 *
 * Reuses Phase 1A deterministic dataset and excludes all 88 unique URLs already inspected
 * in Batch 1 (46) + Batch 2 (42).
 *
 * Remaining RS pool: 72 unique URLs (~84 assignments).
 * Batch 3 selects the first 36 unique URLs prioritized by:
 *   1. Remaining Regional Culture, Heritage, Monasteries & Architecture
 *   2. Gastronomy, Vineyards, Wineries, Ethno-Villages & Artisanal Dining
 *   3. Wellness, Spas & Thermal Heritage
 *   4. Multi-use shared image clusters (so duplicates are caught earlier)
 * Leaving the final ~36 unique URLs cleanly for Batch 4 (Nature, Adventure, Nightlife & Final Consolidation).
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const ROOT = process.cwd();
const P1A_PATH = path.join(ROOT, 'docs/audits/phase1a/serbia_media_phase1a_data.json');
const B1_PATH = path.join(ROOT, 'docs/audits/phase1b/batch1_dedup_manifest.json');
const B2_PATH = path.join(ROOT, 'docs/audits/phase1b/batch2_dedup_manifest.json');
const OUT_DIR = path.join(ROOT, 'docs/audits/phase1b');
const SHEET_DIR = path.join(OUT_DIR, 'sheets');

interface P1AEntry {
  id: string;
  title: string;
  surface: string;
  category: string;
  resolvedUrl: string;
  filename?: string;
  imageFilename?: string;
  width?: number;
  height?: number;
  duplicateClusterSize?: number;
  anomaly?: string;
}

type Batch3Bucket =
  | 'SHARED_CLUSTER_PRIORITY'
  | 'HERITAGE_CULTURE'
  | 'GASTRONOMY_WINE'
  | 'WELLNESS_SPA'
  | 'REGIONAL_HIGHLIGHTS';

function classifyBucket(items: P1AEntry[]): { bucket: Batch3Bucket; priority: number } {
  const combined = items.map((x) => `${x.category || ''} ${x.title || ''}`).join(' ');
  if (items.length > 1) return { bucket: 'SHARED_CLUSTER_PRIORITY', priority: 1 };
  if (/culture|heritage|history|monaster|fortress|museum|art|church|cathedral|gallery|royal|architecture|roman|medieval|palace|synagogue|mosque|library|theatre|theater|memorial/i.test(combined)) {
    return { bucket: 'HERITAGE_CULTURE', priority: 2 };
  }
  if (/food|gastronom|dining|restaurant|wine|winery|vineyard|kafana|coffee|bakery|rakija|rakia|culinary|salas|salaš|market|honey|cheese|truffle|beer|craft|tasting|bistro|ethno|village/i.test(combined)) {
    return { bucket: 'GASTRONOMY_WINE', priority: 3 };
  }
  if (/wellness|spa|banja|thermal|massage|retreat|health|bath|healing|mineral|yoga/i.test(combined)) {
    return { bucket: 'WELLNESS_SPA', priority: 4 };
  }
  return { bucket: 'REGIONAL_HIGHLIGHTS', priority: 5 };
}

async function main() {
  fs.mkdirSync(SHEET_DIR, { recursive: true });
  const p1a = JSON.parse(fs.readFileSync(P1A_PATH, 'utf8'));
  const b1 = JSON.parse(fs.readFileSync(B1_PATH, 'utf8'));
  const b2 = JSON.parse(fs.readFileSync(B2_PATH, 'utf8'));

  const inspectedUrls = new Set<string>([
    ...b1.groups.map((g: any) => g.resolvedUrl),
    ...b2.groups.map((g: any) => g.resolvedUrl),
  ]);

  const entries: P1AEntry[] = p1a.entries;

  // Group ALL remaining (not in Batch 1 or Batch 2) entries by resolvedUrl
  const remainingByUrl = new Map<string, P1AEntry[]>();
  for (const e of entries) {
    if (!e.resolvedUrl || inspectedUrls.has(e.resolvedUrl)) continue;
    const list = remainingByUrl.get(e.resolvedUrl) || [];
    list.push(e);
    remainingByUrl.set(e.resolvedUrl, list);
  }

  const allRemaining = Array.from(remainingByUrl.entries()).map(([url, items]) => {
    const { bucket, priority } = classifyBucket(items);
    const minNum = Math.min(
      ...items.map((x) => (/^\d+$/.test(x.id) ? parseInt(x.id, 10) : 999))
    );
    return { url, items, bucket, priority, minNum };
  });

  allRemaining.sort(
    (a, b) => a.priority - b.priority || b.items.length - a.items.length || a.minNum - b.minNum
  );

  // Split remaining pool evenly: first half (ceil/2) into Batch 3, remainder into Batch 4
  const TARGET_BATCH3 = Math.ceil(allRemaining.length / 2);
  const selected = allRemaining.slice(0, TARGET_BATCH3);
  const deferredToBatch4 = allRemaining.slice(TARGET_BATCH3);

  const tmpDir = '/tmp/p1b_b3';
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });

  const groups: any[] = [];
  const tiles: string[] = [];

  for (let i = 0; i < selected.length; i++) {
    const o = selected[i];
    const tileIndex = i + 1;
    const first = o.items[0];
    const cleanUrlBase = path.basename(o.url.split('?')[0]);
    const safeFilename = first.filename || first.imageFilename || cleanUrlBase;
    const isVideo = /\.mp4(\?|$)/i.test(o.url);
    const rawPath = path.join(tmpDir, `raw_${tileIndex}${isVideo ? '.mp4' : ''}`);
    const framePath = path.join(tmpDir, `frame_${tileIndex}.png`);
    const tilePath = path.join(tmpDir, `tile_${String(tileIndex).padStart(2, '0')}.png`);

    let width = first.width || 0;
    let height = first.height || 0;
    let fetchOk = false;

    try {
      if (o.url.startsWith('/')) {
        const localFile = path.join(ROOT, 'public', o.url.replace(/^\//, '').split('?')[0]);
        if (fs.existsSync(localFile)) {
          fs.copyFileSync(localFile, rawPath);
          fetchOk = true;
        }
      } else {
        const res = await fetch(o.url, { headers: { 'User-Agent': 'IDEMO-Editorial-Audit/1.0' } });
        if (res.ok) {
          fs.writeFileSync(rawPath, Buffer.from(await res.arrayBuffer()));
          fetchOk = true;
        }
      }
      if (fetchOk) {
        let imgSource = `${rawPath}[0]`;
        if (isVideo) {
          execSync(`ffmpeg -y -loglevel error -ss 1 -i "${rawPath}" -frames:v 1 "${framePath}"`);
          imgSource = framePath;
        }
        const dimStr = execSync(`identify -format "%wx%h" "${imgSource}"`).toString().trim();
        const [w, h] = dimStr.split('x').map(Number);
        if (w && h) {
          width = w;
          height = h;
        }
        const idsLabel = o.items.map((x) => x.id).slice(0, 3).join(',');
        const extra = o.items.length > 3 ? `+${o.items.length - 3}` : '';
        const lbl1 = `#${String(tileIndex).padStart(2, '0')} [${idsLabel}${extra}] ${width}x${height}`;
        const lbl2 = `${first.title.slice(0, 34)}`.replace(/["'\\`]/g, '');
        execSync(
          `convert "${imgSource}" -auto-orient -resize 360x220^ -gravity center -extent 360x220 ` +
            `-background "#1c1c1c" -gravity south -splice 0x44 ` +
            `-fill "#f5f0e6" -font /usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf -pointsize 12 -annotate +0+24 "${lbl1}" ` +
            `-fill "#d6cfc2" -font /usr/share/fonts/truetype/dejavu/DejaVuSans.ttf -pointsize 10 -annotate +0+8 "${lbl2}" ` +
            `"${tilePath}"`
        );
        tiles.push(tilePath);
      }
    } catch (err: any) {
      console.error(`Tile #${tileIndex} failed (${o.url}):`, err.message);
    }

    groups.push({
      tileIndex,
      bucket: o.bucket,
      filename: safeFilename,
      resolvedUrl: o.url,
      isVideo,
      width,
      height,
      fetchOk,
      items: o.items.map((x) => ({
        id: x.id,
        title: x.title,
        surface: x.surface,
        category: x.category,
        bucket: o.bucket,
      })),
    });
  }

  // Stitch into 3 compact sheets of 12 tiles each (4x3) for ultra-clear visual inspection
  const sheets: string[] = [];
  const perSheet = 12;
  for (let s = 0; s < Math.ceil(tiles.length / perSheet); s++) {
    const chunk = tiles.slice(s * perSheet, (s + 1) * perSheet);
    const outSheet = path.join(SHEET_DIR, `batch3_sheet_${s + 1}.png`);
    execSync(
      `montage ${chunk.map((t) => `"${t}"`).join(' ')} -tile 4x -geometry +8+8 -background "#ffffff" "${outSheet}"`
    );
    sheets.push(outSheet);
  }

  const totalAssignments = groups.reduce((acc, g) => acc + g.items.length, 0);
  const batch4Assignments = deferredToBatch4.reduce((acc, g) => acc + g.items.length, 0);

  const manifest = {
    phase: 'Phase 1B — Batch 3',
    generatedAt: new Date().toISOString(),
    uniqueAssets: groups.length,
    totalAssignments,
    remainingForBatch4: {
      uniqueAssets: deferredToBatch4.length,
      totalAssignments: batch4Assignments,
    },
    sheets: sheets.map((s) => path.relative(ROOT, s)),
    groups,
  };

  fs.writeFileSync(path.join(OUT_DIR, 'batch3_dedup_manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(
    `Batch 3 ready: ${groups.length} unique assets (${totalAssignments} assignments), ${sheets.length} sheets. Remaining for Batch 4: ${deferredToBatch4.length} unique (${batch4Assignments} assignments).`
  );
  const byBucket: Record<string, number> = {};
  for (const g of groups) byBucket[g.bucket] = (byBucket[g.bucket] || 0) + 1;
  console.log('Unique assets by bucket:', JSON.stringify(byBucket));
  console.log('--- ITEMS LIST ---');
  for (const g of groups) {
    console.log(
      `#${String(g.tileIndex).padStart(2, '0')} [${g.bucket}] ${g.width}x${g.height} ${g.filename} => ` +
        g.items.map((x: any) => `${x.id}:${x.title} (${x.category})`).join(' | ')
    );
  }
}

main();
