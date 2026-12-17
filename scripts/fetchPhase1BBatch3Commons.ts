/**
 * IDEMO SERBIA — PHASE 1B (BATCH 3) VERIFIED WIKIMEDIA COMMONS CANDIDATE SOURCER
 *
 * Queries Wikimedia Commons categories politely (500ms spacing), filters strictly for
 * open-license landscape photography (>=1200px wide), downloads thumbnails, and builds
 * visual verification contact sheets.
 *
 * NOTE: Approved candidates will NEVER be hotlinked in production; Phase 1C downloads
 * and self-hosts them into IDEMO Supabase Storage with license & author attribution.
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'docs/audits/phase1b');
const SHEET_DIR = path.join(OUT_DIR, 'sheets');

interface TargetQuery {
  code: string;
  label: string;
  categories: string[];
}

const TARGETS: TargetQuery[] = [
  {
    code: 'VRNJACKA',
    label: '4/PKG-024 Vrnjacka Banja',
    categories: ['Category:Vrnjačka Banja', 'Category:Belimarković Castle'],
  },
  {
    code: 'KABLAR',
    label: '110 Ovcar-Kablar Meanders',
    categories: ['Category:Ovčar-Kablar Gorge', 'Category:Kablar'],
  },
  {
    code: 'LUKOVSKA',
    label: '146 Lukovska Banja',
    categories: ['Category:Lukovska Banja', 'Category:Sokobanja'],
  },
  {
    code: 'MAGLIC',
    label: '115 Maglic Fortress',
    categories: ['Category:Maglič Fortress'],
  },
  {
    code: 'BAC',
    label: '118 Bac Fortress',
    categories: ['Category:Bač Fortress'],
  },
  {
    code: 'SMEDEREVO',
    label: '120 Smederevo Fortress Danube',
    categories: ['Category:Smederevo Fortress'],
  },
  {
    code: 'NOVIPAZAR',
    label: '123 Novi Pazar Altun-Alem',
    categories: ['Category:Altun-Alem Mosque', 'Category:Novi Pazar'],
  },
  {
    code: 'KRAGUJEVAC',
    label: '131 Kragujevac Heritage',
    categories: ['Category:Knežev Arsenal', 'Category:First Kragujevac Gymnasium'],
  },
  {
    code: 'NEBOJSA',
    label: '151 Nebojsa Tower',
    categories: ['Category:Nebojša Tower'],
  },
  {
    code: 'BAJRAKLI',
    label: '153 Bajrakli Mosque',
    categories: ['Category:Bajrakli Mosque, Belgrade'],
  },
  {
    code: 'NISVILLE',
    label: '101 Nisville Jazz Festival',
    categories: ['Category:Nišville', 'Category:Niš Fortress'],
  },
  {
    code: 'PROKUPAC',
    label: '138 Prokupac Toplica Wine',
    categories: ['Category:Vineyards in Serbia', 'Category:Prokupac'],
  },
  {
    code: 'LOKOSNICA',
    label: '139 Donja Lokosnica Peppers',
    categories: ['Category:Donja Lokošnica'],
  },
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function isOpenLicense(lic: string): boolean {
  return /(cc[\s-]?by|cc0|public domain|pd-)/i.test(lic || '');
}

function stripHtml(s: string): string {
  return (s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

async function fetchCategoryFiles(category: string): Promise<any[]> {
  const url =
    `https://commons.wikimedia.org/w/api.php?action=query&generator=categorymembers` +
    `&gcmtitle=${encodeURIComponent(category)}&gcmtype=file&gcmlimit=25` +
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
    if (w < 1200 || ratio < 1.15 || ratio > 2.2) continue;
    if (/\.(svg|pdf|tif|tiff|ogg|ogv|webm|djvu)$/i.test(p.title)) continue;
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
    });
  }
  // Prefer crisp 3:2 / 4:3 high-res photos
  out.sort((a, b) => b.width * b.height - a.width * a.height);
  return out;
}

async function main() {
  const tmpDir = '/tmp/p1b_b3_cand';
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });

  const results: any[] = [];
  const tiles: string[] = [];
  let idx = 0;

  for (const t of TARGETS) {
    let pool: any[] = [];
    const seen = new Set<string>();
    for (const cat of t.categories) {
      await sleep(500);
      const files = await fetchCategoryFiles(cat);
      for (const f of files) {
        if (!seen.has(f.title)) {
          seen.add(f.title);
          pool.push(f);
        }
      }
      if (pool.length >= 6) break;
    }

    const picked = pool.slice(0, 3);
    console.log(`${t.code}: found ${pool.length} valid landscape photos, downloading top ${picked.length}`);

    for (const cand of picked) {
      idx++;
      const cid = `C${String(idx).padStart(2, '0')}`;
      const rawPath = path.join(tmpDir, `${cid}.jpg`);
      const tilePath = path.join(tmpDir, `tile_${cid}.png`);
      let ok = false;
      try {
        await sleep(350);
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
        } else {
          console.log(`  Thumb HTTP ${r.status} for ${cand.title}`);
        }
      } catch (e: any) {
        console.log(`  Err ${cand.title}: ${e.message}`);
      }
      results.push({ cid, targetCode: t.code, targetLabel: t.label, ok, ...cand });
    }
  }

  // Stitch into 2 sheets of 18 max (3x6 or 4x5)
  const sheets: string[] = [];
  const perSheet = 16;
  for (let s = 0; s < Math.ceil(tiles.length / perSheet); s++) {
    const chunk = tiles.slice(s * perSheet, (s + 1) * perSheet);
    const outSheet = path.join(SHEET_DIR, `batch3_candidates_${s + 1}.png`);
    execSync(
      `montage ${chunk.map((t) => `"${t}"`).join(' ')} -tile 4x -geometry +8+8 -background "#ffffff" "${outSheet}"`
    );
    sheets.push(outSheet);
  }

  fs.writeFileSync(
    path.join(OUT_DIR, 'batch3_commons_candidates.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), count: results.length, sheets, candidates: results }, null, 2)
  );
  console.log(`Done! ${tiles.length}/${results.length} candidate tiles across ${sheets.length} sheets.`);
}

main();
