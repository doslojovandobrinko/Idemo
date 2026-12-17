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
  { code: 'MAGLIC', label: '115 Maglic Fortress', cats: ['Category:Maglič', 'Category:Maglič Castle'], prefer: /magli|ibar|fortress|tvr/i },
  { code: 'KABLAR', label: '110 Ovcar-Kablar Meanders', cats: ['Category:Ovčar-Kablar Gorge', 'Category:Kablar', 'Category:West Morava'], prefer: /meand|kablar|klisur|view|pogled|morav/i },
  { code: 'SMEDEREVO', label: '120 Smederevo Fortress Danube', cats: ['Category:Smederevo Fortress'], prefer: /dunav|danube|river|sunset|panorama|view|aerial|tvrdjava|fortress/i },
  { code: 'NEBOJSA', label: '151 Nebojsa Tower', cats: ['Category:Kula Nebojša', 'Category:Belgrade Fortress'], prefer: /neboj|kula|tower/i },
  { code: 'BAJRAKLI', label: '153 Bajrakli Mosque', cats: ['Category:Bajrakli Mosque', 'Category:Bajrakli džamija'], prefer: /bajrakli|mosque|dzamij/i },
  { code: 'KRAGUJEVAC', label: '131 Kragujevac Heritage', cats: ['Category:Prva kragujevačka gimnazija', 'Category:Kragujevac', 'Category:Military-Technical Institute in Kragujevac'], prefer: /gimnaz|arsenal|kragujev|konak|building|palace/i },
  { code: 'VRNJACKA', label: '4 Vrnjacka Banja Park', cats: ['Category:Zamak Belimarković', 'Category:Vrnjačka Banja'], prefer: /park|bridge|most|belimark|zamak|promenad|spring|izvor/i },
  { code: 'NISVILLE', label: '101 Nisville Jazz', cats: ['Category:Nišville', 'Category:Nišville Jazz Festival'], prefer: /nisvil|jazz|stage|concert|music|fortress/i },
];

async function fetchCategoryFiles(category: string, prefer: RegExp): Promise<any[]> {
  const url =
    `https://commons.wikimedia.org/w/api.php?action=query&generator=categorymembers` +
    `&gcmtitle=${encodeURIComponent(category)}&gcmtype=file&gcmlimit=50` +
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
    if (/sign|straßen|road|map|logo|flag|coat|plaque|panel|inside|interior/i.test(p.title)) continue;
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
  const tmpDir = '/tmp/p1b_b3_cand2';
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });
  const results: any[] = [];
  const tiles: string[] = [];
  let idx = 24;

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
    // Filter out already seen in pass 1 if possible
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
    const outSheet = path.join(SHEET_DIR, 'batch3_candidates_3.png');
    execSync(
      `montage ${tiles.map((t) => `"${t}"`).join(' ')} -tile 4x -geometry +8+8 -background "#ffffff" "${outSheet}"`
    );
  }
  fs.writeFileSync(
    path.join(OUT_DIR, 'batch3_commons_candidates_pass2.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), count: results.length, candidates: results }, null, 2)
  );
  console.log(`Pass 2 done: ${tiles.length}/${results.length} tiles.`);
}

main();
