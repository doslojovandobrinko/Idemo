/**
 * IDEMO SERBIA — PHASE 1B (BATCH 2) DEDUPLICATION & CONTACT SHEET BUILDER
 *
 * Reuses Phase 1A deterministic dataset + excludes all 46 unique URLs already inspected in Batch 1.
 * Batch 2 Scope (~38-42 unique assets):
 *   1. All remaining Editorial Collections (EC-001..EC-010 heroes + gallery images)
 *   2. All 6 Onboarding Media assets
 *   3. Remaining 3 Made in Serbia products (Homolje Honey, Karlovci Bermet, Pirot Kilim)
 *   4. All remaining Heritage Drafts (FT-01..04, WW-01..04)
 *   5. Top Belgrade & Novi Sad Explore recommendations (highest visitor visibility) until ~40 unique assets
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const ROOT = process.cwd();
const P1A_PATH = path.join(ROOT, 'docs/audits/phase1a/serbia_media_phase1a_data.json');
const B1_PATH = path.join(ROOT, 'docs/audits/phase1b/batch1_dedup_manifest.json');
const OUT_DIR = path.join(ROOT, 'docs/audits/phase1b');
const SHEET_DIR = path.join(OUT_DIR, 'sheets');

interface P1AEntry {
  id: string;
  title: string;
  surface: string;
  category: string;
  resolvedUrl: string;
  filename: string;
  width?: number;
  height?: number;
  duplicateClusterSize?: number;
  anomaly?: string;
}

async function main() {
  fs.mkdirSync(SHEET_DIR, { recursive: true });
  const p1a = JSON.parse(fs.readFileSync(P1A_PATH, 'utf8'));
  const b1 = JSON.parse(fs.readFileSync(B1_PATH, 'utf8'));
  const b1Urls = new Set<string>(b1.groups.map((g: any) => g.resolvedUrl));

  const entries: P1AEntry[] = p1a.entries;

  // Group ALL remaining (not in Batch 1) entries by resolvedUrl
  const remainingByUrl = new Map<string, P1AEntry[]>();
  for (const e of entries) {
    if (!e.resolvedUrl || b1Urls.has(e.resolvedUrl)) continue;
    const list = remainingByUrl.get(e.resolvedUrl) || [];
    list.push(e);
    remainingByUrl.set(e.resolvedUrl, list);
  }

  // Classify each unique remaining URL into Batch 2 priority buckets
  type Batch2Bucket =
    | 'EDITORIAL_COLLECTIONS'
    | 'ONBOARDING_MEDIA'
    | 'MADE_IN_SERBIA'
    | 'HERITAGE_DRAFTS'
    | 'BELGRADE_NOVI_SAD_EXPLORE';

  const selectedUrls = new Map<string, { bucket: Batch2Bucket; priority: number }>();

  for (const [url, list] of remainingByUrl.entries()) {
    const surfaces = list.map((x) => x.surface);
    if (surfaces.some((s) => s === 'Made in Serbia')) {
      selectedUrls.set(url, { bucket: 'MADE_IN_SERBIA', priority: 1 });
    } else if (surfaces.some((s) => s === 'Onboarding Media')) {
      selectedUrls.set(url, { bucket: 'ONBOARDING_MEDIA', priority: 2 });
    } else if (surfaces.some((s) => s === 'Editorial Collection')) {
      selectedUrls.set(url, { bucket: 'EDITORIAL_COLLECTIONS', priority: 3 });
    } else if (surfaces.some((s) => s.includes('Heritage Draft'))) {
      selectedUrls.set(url, { bucket: 'HERITAGE_DRAFTS', priority: 4 });
    }
  }

  // Top up to 42 unique assets with Belgrade / Novi Sad Explore heroes (prioritizing lower numeric IDs & multi-use clusters)
  const TARGET_UNIQUE = 42;
  const belgradeNsCandidates: Array<{ url: string; score: number }> = [];
  for (const [url, list] of remainingByUrl.entries()) {
    if (selectedUrls.has(url)) continue;
    const isCityHero = list.some((x) =>
      /belgrade|beograd|kalemegdan|skadarlija|zemun|sava|dorcol|dorćol|novi sad|petrovaradin|ada|knez|tesla|kosancic|kosančić|savski|beton hala|aval|fruška|karlovci/i.test(
        `${x.title} ${x.filename}`
      )
    );
    if (!isCityHero) continue;
    const minNum = Math.min(
      ...list.map((x) => (/^\d+$/.test(x.id) ? parseInt(x.id, 10) : 999))
    );
    const clusterBonus = list.length > 1 ? -100 : 0;
    belgradeNsCandidates.push({ url, score: minNum + clusterBonus });
  }
  belgradeNsCandidates.sort((a, b) => a.score - b.score);

  for (const c of belgradeNsCandidates) {
    if (selectedUrls.size >= TARGET_UNIQUE) break;
    selectedUrls.set(c.url, { bucket: 'BELGRADE_NOVI_SAD_EXPLORE', priority: 5 });
  }

  // Also check if any EC-001..EC-010 hero/gallery asset was ALREADY inspected in Batch 1 (note for cross-reference without re-inspecting!)
  const b1EcCrossRefs = entries.filter(
    (e) => e.surface === 'Editorial Collection' && b1Urls.has(e.resolvedUrl)
  );

  // Build ordered groups
  const ordered = Array.from(selectedUrls.entries())
    .map(([url, meta]) => ({
      url,
      bucket: meta.bucket,
      priority: meta.priority,
      items: remainingByUrl.get(url)!,
    }))
    .sort((a, b) => a.priority - b.priority || a.items[0].id.localeCompare(b.items[0].id));

  const tmpDir = '/tmp/p1b_b2';
  fs.mkdirSync(tmpDir, { recursive: true });

  const groups: any[] = [];
  const tiles: string[] = [];

  for (let i = 0; i < ordered.length; i++) {
    const o = ordered[i];
    const tileIndex = i + 1;
    const first = o.items[0];
    const cleanUrlBase = path.basename(o.url.split('?')[0]);
    const safeFilename = (first as any).filename || (first as any).imageFilename || cleanUrlBase;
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
        const lbl1 = `#${String(tileIndex).padStart(2, '0')} [${idsLabel}${extra}] ${width}x${height}${isVideo ? ' MP4' : ''}`;
        const lbl2 = `${o.bucket.replace(/_/g, ' ').slice(0, 14)} | ${safeFilename.slice(0, 26)}`.replace(/["'\\`]/g, '');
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

  // Stitch into 3 compact sheets of 14 tiles each (4x4 / 4x4 / 4x4) for crisp visual readability
  const sheets: string[] = [];
  const perSheet = 14;
  for (let s = 0; s < Math.ceil(tiles.length / perSheet); s++) {
    const chunk = tiles.slice(s * perSheet, (s + 1) * perSheet);
    const outSheet = path.join(SHEET_DIR, `batch2_sheet_${s + 1}.png`);
    execSync(
      `montage ${chunk.map((t) => `"${t}"`).join(' ')} -tile 4x -geometry +8+8 -background "#ffffff" "${outSheet}"`
    );
    sheets.push(outSheet);
  }

  const totalAssignments = groups.reduce((acc, g) => acc + g.items.length, 0);
  const manifest = {
    phase: 'Phase 1B — Batch 2',
    generatedAt: new Date().toISOString(),
    uniqueAssets: groups.length,
    totalAssignments,
    batch1EditorialCollectionCrossRefs: b1EcCrossRefs.map((e) => ({
      id: e.id,
      title: e.title,
      filename: e.filename,
      resolvedUrl: e.resolvedUrl,
    })),
    sheets: sheets.map((s) => path.relative(ROOT, s)),
    groups,
  };

  fs.writeFileSync(path.join(OUT_DIR, 'batch2_dedup_manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(
    `Batch 2 ready: ${groups.length} unique assets (${totalAssignments} assignments), ${sheets.length} sheets, ${b1EcCrossRefs.length} EC cross-refs already scored in Batch 1.`
  );
  const byBucket: Record<string, number> = {};
  for (const g of groups) byBucket[g.bucket] = (byBucket[g.bucket] || 0) + 1;
  console.log('Unique assets by bucket:', JSON.stringify(byBucket));
}

main();
