/**
 * IDEMO SERBIA — PHASE 1B (BATCH 4) VERIFIED WIKIMEDIA COMMONS CANDIDATE SOURCER
 *
 * Uses Wikimedia Commons categorymembers API politely (400ms spacing) for verifiable
 * Serbian nature landmarks in Batch 4 needing clean horizontal landscape photography.
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'docs/audits/phase1b');
const SHEET_DIR = path.join(OUT_DIR, 'sheets');

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const stripHtml = (s: string) => (s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const isOpenLicense = (lic: string) => /(cc[\s-]?by|cc0|public domain|pd-)/i.test(lic || '');

const TARGETS = [
  {
    code: 'VRATNA',
    label: '104 Vratna Natural Bridges',
    cats: ['Category:Vratna Gates', 'Category:Prerasti reke Vratne', 'Category:Vratna Monastery'],
    prefer: /vratn|prerast|gate|bridge|arch|kapij/i,
  },
  {
    code: 'TARA_RAFT',
    label: '85 Tara River Rafting',
    cats: ['Category:Tara River Canyon', 'Category:Rafting on Tara River', 'Category:Tara River'],
    prefer: /raft|canyon|kanjon|tara|river/i,
  },
  {
    code: 'RAJAC',
    label: 'F1-04 Rajac Alpine Meadow',
    cats: ['Category:Rajac', 'Category:Suvobor'],
    prefer: /rajac|meadow|livad|view|panorama|mountain|planin/i,
  },
  {
    code: 'KRUPAJ',
    label: '107 Krupaj Spring',
    cats: ['Category:Krupajsko vrelo', 'Category:Krupaj Spring'],
    prefer: /krupaj|vrelo|spring/i,
  },
  {
    code: 'SUVA',
    label: 'F1-03 Suva Planina Trem',
    cats: ['Category:Suva Planina', 'Category:Trem (Suva Planina)'],
    prefer: /trem|suva|ridge|peak|vrh|cliff/i,
  },
  {
    code: 'DJERDAP_ROAD',
    label: '83 Djerdap Danube Road',
    cats: ['Category:Đerdap National Park', 'Category:Iron Gates'],
    prefer: /djerdap|đerdap|danube|dunav|road|gorge|kazan/i,
  },
];

async function fetchCategoryFiles(category: string, prefer: RegExp): Promise<any[]> {
  const url =
    `https://commons.wikimedia.org/w/api.php?action=query&generator=categorymembers` +
    `&gcmtitle=${encodeURIComponent(category)}&gcmtype=file&gcmlimit=45` +
    `&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=640&format=json`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'IDEMO-Editorial-Audit/1.0 (https://idemo.travel)' },
  });
  if (!res.ok) return [];
  const data = await res.json();
  const pages = Object.values(data?.query?.pages || {}) as any[];
  const out: any[] = [];
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    if (!ii) continue;
    const w = ii.width || 0;
    const h = ii.height || 0;
    const ratio = h > 0 ? w / h : 0;
    const lic = stripHtml(ii.extmetadata?.LicenseShortName?.value || '');
    const author = stripHtml(ii.extmetadata?.Artist?.value || 'Unknown');
    const desc = stripHtml(ii.extmetadata?.ImageDescription?.value || '');
    if (!isOpenLicense(lic)) continue;
    if (w < 1200 || ratio < 1.2 || ratio > 2.0) continue;
    if (/\.(svg|pdf|tif|tiff|ogg|ogv|webm|djvu)$/i.test(p.title)) continue;
    if (/sign|map|logo|kosidba|crowd|people|plaque|monument|spomenik/i.test(`${p.title} ${desc}`)) continue;
    const prefScore = prefer.test(`${p.title} ${desc}`) ? 10 : 0;
    out.push({
      title: p.title,
      url: ii.url,
      thumbUrl: ii.thumburl || ii.url,
      descriptionUrl: ii.descriptionurl,
      width: w,
      height: h,
      ratio: Number(ratio.toFixed(2)),
      license: lic,
      author: author.slice(0, 80),
      description: desc.slice(0, 140),
      prefScore,
    });
  }
  out.sort((a, b) => b.prefScore - a.prefScore || b.width - a.width);
  return out;
}

async function main() {
  const tmpDir = '/tmp/p1b_b4_cand';
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });
  const results: any[] = [];
  const tiles: string[] = [];
  let idx = 0;

  for (const t of TARGETS) {
    let pool: any[] = [];
    const seen = new Set<string>();
    for (const cat of t.cats) {
      await sleep(400);
      const files = await fetchCategoryFiles(cat, t.prefer);
      for (const f of files) {
        if (!seen.has(f.title)) {
          seen.add(f.title);
          pool.push(f);
        }
      }
      if (pool.length >= 8) break;
    }
    const picked = pool.slice(0, 3);
    console.log(`${t.code}: found ${pool.length}, picked ${picked.length}`);
    for (const cand of picked) {
      idx++;
      const cid = `C${String(idx).padStart(2, '0')}`;
      const rawPath = path.join(tmpDir, `${cid}.jpg`);
      const tilePath = path.join(tmpDir, `tile_${cid}.png`);
      let ok = false;
      try {
        await sleep(300);
        const r = await fetch(cand.thumbUrl, {
          headers: { 'User-Agent': 'IDEMO-Editorial-Audit/1.0 (https://idemo.travel)' },
        });
        if (r.ok) {
          fs.writeFileSync(rawPath, Buffer.from(await r.arrayBuffer()));
          const lbl1 = `${cid} [${t.code}] ${cand.width}x${cand.height} ${cand.license.slice(0, 14)}`;
          const lbl2 = cand.title.replace(/^File:/, '').slice(0, 38).replace(/["'\\`]/g, '');
          execSync(
            `convert "${rawPath}[0]" -auto-orient -resize 360x220^ -gravity center -extent 360x220 ` +
              `-background "#18221e" -gravity south -splice 0x44 ` +
              `-fill "#f5f0e6" -font /usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf -pointsize 11 -annotate +0+24 "${lbl1}" ` +
              `-fill "#cde0d7" -font /usr/share/fonts/truetype/dejavu/DejaVuSans.ttf -pointsize 10 -annotate +0+8 "${lbl2}" ` +
              `"${tilePath}"`
          );
          tiles.push(tilePath);
          ok = true;
        }
      } catch (e: any) {
        console.log(`  Err ${cand.title}: ${e.message}`);
      }
      results.push({ cid, targetCode: t.code, targetLabel: t.label, ok, ...cand });
    }
  }

  if (tiles.length > 0) {
    const outSheet = path.join(SHEET_DIR, 'batch4_candidates_1.png');
    execSync(
      `montage ${tiles.map((t) => `"${t}"`).join(' ')} -tile 4x -geometry +8+8 -background "#ffffff" "${outSheet}"`
    );
  }
  fs.writeFileSync(
    path.join(OUT_DIR, 'batch4_commons_candidates.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), count: results.length, candidates: results }, null, 2)
  );
  console.log(`Batch 4 Commons done: ${tiles.length}/${results.length} tiles.`);
}

main();
