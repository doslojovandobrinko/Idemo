/**
 * IDEMO SERBIA — PHASE 1B (BATCH 4 — FINAL BATCH) DEDUPLICATION & CONTACT SHEET BUILDER
 *
 * Excludes all 124 unique URLs already inspected in Batches 1 (46), 2 (42), and 3 (36),
 * assembling the final 36 unique Serbia URLs (36 assignments) to achieve 100% visual coverage
 * of the entire Serbia catalogue (160/160 unique assets).
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const ROOT = process.cwd();
const P1A_PATH = path.join(ROOT, 'docs/audits/phase1a/serbia_media_phase1a_data.json');
const B1_PATH = path.join(ROOT, 'docs/audits/phase1b/batch1_dedup_manifest.json');
const B2_PATH = path.join(ROOT, 'docs/audits/phase1b/batch2_dedup_manifest.json');
const B3_PATH = path.join(ROOT, 'docs/audits/phase1b/batch3_dedup_manifest.json');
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
}

type Batch4Bucket = 'NATURE_ADVENTURE' | 'WELLNESS_MEDICAL' | 'NIGHTLIFE_FESTIVALS' | 'REGIONAL_EXPERIENCES';

function classifyBucket(items: P1AEntry[]): { bucket: Batch4Bucket; priority: number } {
  const combined = items.map((x) => `${x.category || ''} ${x.title || ''}`).join(' ');
  if (/wellbeing|wellness|medical|spa|banja|thermal|clinic/i.test(combined)) {
    return { bucket: 'WELLNESS_MEDICAL', priority: 1 };
  }
  if (/nature|mountain|river|canyon|lake|park|forest|cave|rafting|hiking|kayak|cycling|ski|tara|uvac|drina|kopaonik|zlatibor|stara planina|fruška|golubac|danube/i.test(combined)) {
    return { bucket: 'NATURE_ADVENTURE', priority: 2 };
  }
  if (/clubbing|nightlife|bar|club|festival|music|jazz|exit/i.test(combined)) {
    return { bucket: 'NIGHTLIFE_FESTIVALS', priority: 3 };
  }
  return { bucket: 'REGIONAL_EXPERIENCES', priority: 4 };
}

function cleanMojibake(s: string): string {
  return String(s || '')
    .replace(/Ä\u0090/g, 'Đ')
    .replace(/Ä\u008d/g, 'č')
    .replace(/Ä\u0087/g, 'ć')
    .replace(/Ĺˇ/g, 'š')
    .replace(/Ĺž/g, 'ž')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, '');
}

async function main() {
  fs.mkdirSync(SHEET_DIR, { recursive: true });
  const p1a = JSON.parse(fs.readFileSync(P1A_PATH, 'utf8'));
  const b1 = JSON.parse(fs.readFileSync(B1_PATH, 'utf8'));
  const b2 = JSON.parse(fs.readFileSync(B2_PATH, 'utf8'));
  const b3 = JSON.parse(fs.readFileSync(B3_PATH, 'utf8'));

  const inspectedUrls = new Set<string>([
    ...b1.groups.map((g: any) => g.resolvedUrl),
    ...b2.groups.map((g: any) => g.resolvedUrl),
    ...b3.groups.map((g: any) => g.resolvedUrl),
  ]);

  const entries: P1AEntry[] = p1a.entries;
  const remainingByUrl = new Map<string, P1AEntry[]>();
  for (const e of entries) {
    if (!e.resolvedUrl || inspectedUrls.has(e.resolvedUrl)) continue;
    const list = remainingByUrl.get(e.resolvedUrl) || [];
    list.push(e);
    remainingByUrl.set(e.resolvedUrl, list);
  }

  const ordered = Array.from(remainingByUrl.entries()).map(([url, items]) => {
    const { bucket, priority } = classifyBucket(items);
    const minNum = Math.min(
      ...items.map((x) => (/^\d+$/.test(x.id) ? parseInt(x.id, 10) : 999))
    );
    return { url, items, bucket, priority, minNum };
  });

  ordered.sort((a, b) => a.priority - b.priority || a.minNum - b.minNum);

  const tmpDir = '/tmp/p1b_b4';
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });

  const groups: any[] = [];
  const tiles: string[] = [];

  for (let i = 0; i < ordered.length; i++) {
    const o = ordered[i];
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
        const lbl1 = `#${String(tileIndex).padStart(2, '0')} [${idsLabel}] ${width}x${height}`;
        const lbl2 = cleanMojibake(first.title).slice(0, 34).replace(/["'\\`]/g, '');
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
        title: cleanMojibake(x.title),
        surface: x.surface,
        category: x.category,
        bucket: o.bucket,
      })),
    });
  }

  const sheets: string[] = [];
  const perSheet = 12;
  for (let s = 0; s < Math.ceil(tiles.length / perSheet); s++) {
    const chunk = tiles.slice(s * perSheet, (s + 1) * perSheet);
    const outSheet = path.join(SHEET_DIR, `batch4_sheet_${s + 1}.png`);
    execSync(
      `montage ${chunk.map((t) => `"${t}"`).join(' ')} -tile 4x -geometry +8+8 -background "#ffffff" "${outSheet}"`
    );
    sheets.push(outSheet);
  }

  const totalAssignments = groups.reduce((acc, g) => acc + g.items.length, 0);
  const manifest = {
    phase: 'Phase 1B — Batch 4 (Final)',
    generatedAt: new Date().toISOString(),
    uniqueAssets: groups.length,
    totalAssignments,
    sheets: sheets.map((s) => path.relative(ROOT, s)),
    groups,
  };

  fs.writeFileSync(path.join(OUT_DIR, 'batch4_dedup_manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(`Batch 4 (FINAL) ready: ${groups.length} unique assets (${totalAssignments} assignments), ${sheets.length} sheets.`);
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
