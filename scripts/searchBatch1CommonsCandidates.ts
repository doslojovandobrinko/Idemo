#!/usr/bin/env npx tsx
/**
 * IDEMO SERBIA — PHASE 1B (BATCH 1) WIKIMEDIA COMMONS AUTHENTIC CANDIDATE RESEARCHER
 * Queries Wikimedia Commons API for geographically authentic, high-resolution,
 * commercially licensed (CC BY / CC BY-SA / CC0 / PD) photographs of real Serbian
 * landmarks and heritage subjects for Batch 1 replacements, and builds a single
 * visual verification sheet so every replacement candidate is visually scored.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT_DIR = process.cwd();
const OUT_DIR = path.join(ROOT_DIR, 'docs', 'audits', 'phase1b');
const SHEETS_DIR = path.join(OUT_DIR, 'sheets');
const TMP_DIR = '/tmp/idemo_phase1b_candidates';

interface SearchTarget {
  recId: string;
  label: string;
  queries: string[];
  preferPortrait?: boolean;
}

const TARGETS: SearchTarget[] = [
  { recId: '119', label: 'Fetislam Fortress Kladovo', queries: ['Fetislam fortress Kladovo', 'Тврђава Фетислам Кладово', 'Fetislam'] },
  { recId: '148', label: 'Ram Fortress Danube', queries: ['Ram Fortress Serbia Danube', 'Tvrđava Ram Dunav', 'Ram fortress'] },
  { recId: '116', label: 'Rača Monastery Tara', queries: ['Manastir Rača Bajina Bašta', 'Raca Monastery Serbia', 'Манастир Рача'] },
  { recId: '114', label: 'Obedska Bara', queries: ['Obedska bara Serbia', 'Обедска бара'] },
  { recId: '111', label: 'Golija Mountain Serbia', queries: ['Golija mountain Serbia', 'Голија планина', 'Golija Serbia landscape'] },
  { recId: '106', label: 'Rosomača Canyon (Rosomački Lonci)', queries: ['Rosomački lonci', 'Росомачки лонци', 'Slavinja canyon Serbia'] },
  { recId: '133', label: 'Rogljevo Stone Wine Village', queries: ['Rogljevačke pimnice', 'Rogljevo pimnice', 'Рогљевачке пивнице', 'Rogljevo wine cellars'] },
  { recId: '134', label: 'Bukovo Monastery Negotin', queries: ['Manastir Bukovo Negotin', 'Bukovo Monastery Serbia', 'Манастир Буково'] },
  { recId: '137', label: 'Župa Wine Country Aleksandrovac', queries: ['Župa Aleksandrovac vinogradi', 'Aleksandrovac vineyards Serbia', 'Poljana Župa Serbia'] },
  { recId: '154', label: 'National Museum Niš Archaeological Hall', queries: ['Narodni muzej Niš', 'National Museum Niš', 'Народни музеј Ниш'] },
  { recId: 'PKG-028', label: 'Kovačica Naïve Art Gallery', queries: ['Galerija naivne umetnosti Kovačica', 'Kovačica naive art', 'Kovacica gallery'] },
  { recId: 'G-05', label: 'Serbian Traditional Opanak Craft', queries: ['Opanak Serbia', 'Opanci traditional Serbia', 'Опанци'] },
  { recId: 'G-06', label: 'Gradac River / Serbian Watermill', queries: ['Vodenica Srbija', 'Reka Gradac Valjevo', 'Watermill Serbia'] },
  { recId: 'G-07', label: 'Traditional Silver Filigree', queries: ['Filigree silver craft Balkans', 'Filigran nakit', 'Silver filigree workshop'] },
  { recId: 'G-08', label: 'Traditional Oak Barrel Cooperage', queries: ['Wine barrels oak cellar Serbia', 'Cooper barrel making oak', 'Bure vinarija Srbija'] },
  { recId: '141', label: 'Pešter Plateau Sjenica Highlands', queries: ['Pešter plateau Serbia', 'Пештерска висораван', 'Sjenica Pešter'] },
  { recId: 'G-10', label: 'Pešter / Sjenica Highland Dairy', queries: ['Sjenički sir', 'Pešter sheep pasture Serbia', 'Sjenica plateau Serbia'] },
];

interface CommonsCandidate {
  recId: string;
  targetLabel: string;
  fileTitle: string;
  filePageUrl: string;
  imageUrl: string;
  thumbUrl: string;
  width: number;
  height: number;
  aspectRatio: number;
  licenseShort: string;
  licenseUrl: string;
  artist: string;
  credit: string;
  description: string;
}

function stripHtml(str: string): string {
  return String(str || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function isAllowedCommercialLicense(licenseShort: string): boolean {
  const l = licenseShort.toLowerCase();
  return (
    l.includes('cc by-sa') ||
    l.includes('cc-by-sa') ||
    l.includes('cc by ') ||
    l.includes('cc-by ') ||
    l === 'cc by' ||
    l.includes('cc0') ||
    l.includes('public domain') ||
    l === 'pd'
  );
}

async function searchCommons(query: string): Promise<CommonsCandidate[]> {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    generator: 'search',
    gsrnamespace: '6', // File:
    gsrsearch: `${query} filetype:bitmap`,
    gsrlimit: '10',
    prop: 'imageinfo',
    iiprop: 'url|size|mime|extmetadata',
    iiurlwidth: '640',
  });
  const url = `https://commons.wikimedia.org/w/api.php?${params.toString()}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'IDEMO-Serbia-Editorial-Audit/1.0 (https://idemo.rs)' },
  });
  if (!res.ok) return [];
  const data: any = await res.json();
  const pages = Object.values(data?.query?.pages || {}) as any[];
  const out: CommonsCandidate[] = [];

  for (const p of pages) {
    const info = p?.imageinfo?.[0];
    if (!info) continue;
    const mime = String(info.mime || '').toLowerCase();
    if (!mime.startsWith('image/jpeg') && !mime.startsWith('image/png') && !mime.startsWith('image/webp')) continue;
    const w = Number(info.width || 0);
    const h = Number(info.height || 0);
    if (w < 1000 || h < 650) continue;
    const ratio = w / h;
    if (ratio < 1.1 || ratio > 2.2) continue; // Landscape friendly for 16/12.2 cards

    const meta = info.extmetadata || {};
    const licShort = stripHtml(meta.LicenseShortName?.value || '');
    if (!isAllowedCommercialLicense(licShort)) continue;

    // Skip maps, coats of arms, signs, plaques, diagrams
    const titleLower = String(p.title || '').toLowerCase();
    if (/(map|karta|grb|coat|logo|sign|tabla|plan|diagram|stamp|postcard|razglednica|plaque|spomenik_tabla)/i.test(titleLower)) {
      continue;
    }

    out.push({
      recId: '',
      targetLabel: '',
      fileTitle: String(p.title || ''),
      filePageUrl: String(info.descriptionurl || ''),
      imageUrl: String(info.url || ''),
      thumbUrl: String(info.thumburl || info.url || ''),
      width: w,
      height: h,
      aspectRatio: Math.round(ratio * 1000) / 1000,
      licenseShort: licShort,
      licenseUrl: stripHtml(meta.LicenseUrl?.value || ''),
      artist: stripHtml(meta.Artist?.value || 'Wikimedia Commons Contributor'),
      credit: stripHtml(meta.Credit?.value || ''),
      description: stripHtml(meta.ImageDescription?.value || '').slice(0, 180),
    });
  }

  // Prefer higher resolution & closer to 1.33-1.6 aspect ratio
  out.sort((a, b) => {
    const scoreA = Math.min(a.width, 3000) / 1000 - Math.abs(a.aspectRatio - 1.45) * 2;
    const scoreB = Math.min(b.width, 3000) / 1000 - Math.abs(b.aspectRatio - 1.45) * 2;
    return scoreB - scoreA;
  });
  return out;
}

async function main() {
  fs.mkdirSync(SHEETS_DIR, { recursive: true });
  fs.mkdirSync(TMP_DIR, { recursive: true });

  const allPicked: Array<CommonsCandidate & { rank: number }> = [];
  const summaryByRec: Record<string, CommonsCandidate[]> = {};

  for (const t of TARGETS) {
    const foundMap = new Map<string, CommonsCandidate>();
    for (const q of t.queries) {
      const results = await searchCommons(q);
      for (const r of results) {
        if (!foundMap.has(r.fileTitle)) {
          r.recId = t.recId;
          r.targetLabel = t.label;
          foundMap.set(r.fileTitle, r);
        }
      }
      if (foundMap.size >= 4) break;
    }
    const top2 = Array.from(foundMap.values()).slice(0, 2);
    summaryByRec[t.recId] = top2;
    top2.forEach((c, idx) => allPicked.push({ ...c, rank: idx + 1 }));
    console.log(`[${t.recId}] ${t.label}: ${top2.length} verified candidates found`);
  }

  // Download thumbnails and build 1-2 candidate contact sheets for visual scoring
  const FONT_BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
  const FONT_REG = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';
  const tilePaths: string[] = [];

  for (let i = 0; i < allPicked.length; i++) {
    const c = allPicked[i];
    const idxStr = String(i + 1).padStart(2, '0');
    const rawPath = path.join(TMP_DIR, `cand_${idxStr}.jpg`);
    const tilePath = path.join(TMP_DIR, `tile_${idxStr}.png`);
    try {
      const res = await fetch(c.thumbUrl, {
        headers: { 'User-Agent': 'IDEMO-Serbia-Editorial-Audit/1.0 (https://idemo.rs)' },
      });
      if (!res.ok) continue;
      fs.writeFileSync(rawPath, Buffer.from(await res.arrayBuffer()));
      const topLbl = `C${idxStr} [${c.recId}#${c.rank}] ${c.licenseShort}`.slice(0, 36);
      const botLbl = c.fileTitle.replace(/^File:/, '').slice(0, 36);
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
        '-pointsize', '13',
        '-annotate', '+0+22', topLbl,
        '-font', FONT_REG,
        '-fill', '#D6D3C9',
        '-pointsize', '11',
        '-annotate', '+0+6', botLbl,
        tilePath,
      ]);
      tilePaths.push(tilePath);
    } catch (err) {
      console.warn(`Skipped C${idxStr} (${c.fileTitle}):`, (err as Error).message);
    }
  }

  const mid = Math.ceil(tilePaths.length / 2);
  if (tilePaths.length > 0) {
    execFileSync('montage', [
      ...tilePaths.slice(0, mid),
      '-tile', '4x',
      '-geometry', '360x240+6+6',
      '-background', '#FAF9F5',
      path.join(SHEETS_DIR, 'batch1_candidates_1.png'),
    ]);
    if (tilePaths.length > mid) {
      execFileSync('montage', [
        ...tilePaths.slice(mid),
        '-tile', '4x',
        '-geometry', '360x240+6+6',
        '-background', '#FAF9F5',
        path.join(SHEETS_DIR, 'batch1_candidates_2.png'),
      ]);
    }
  }

  const outJson = path.join(OUT_DIR, 'batch1_commons_candidates.json');
  fs.writeFileSync(outJson, JSON.stringify({ generatedAt: new Date().toISOString(), candidates: allPicked, byRec: summaryByRec }, null, 2), 'utf8');
  console.log(`\nSaved ${allPicked.length} verified Commons candidates to docs/audits/phase1b/batch1_commons_candidates.json`);
  allPicked.forEach((c, i) => {
    console.log(`C${String(i + 1).padStart(2, '0')} [${c.recId}#${c.rank}] ${c.width}x${c.height} | ${c.licenseShort} | ${c.artist.slice(0, 28)} | ${c.fileTitle}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
