/**
 * IDEMO SERBIA — PHASE 1C (TRACK A) SELF-HOSTED COMMONS ASSET PIPELINE
 *
 * Downloads all 15 unique Creator-approved Wikimedia Commons originals (covering all 16 Track A
 * assignments), converts them to optimized high-DPI landscape WebP (max 1600px wide, q=86,
 * auto-oriented, metadata-stripped), saves them to public/media/serbia-curated/, verifies
 * every single resulting image's dimensions & non-zero size, and writes a complete
 * CC attribution & integrity manifest to docs/audits/phase1c/trackA_selfhosted_manifest.json.
 *
 * ZERO Wikimedia hotlinking in production.
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import crypto from 'crypto';

const ROOT = process.cwd();
const BLUEPRINT_PATH = path.join(ROOT, 'docs/audits/phase1b/phase1c_execution_blueprint.json');
const OUT_MEDIA_DIR = path.join(ROOT, 'public/media/serbia-curated');
const OUT_AUDIT_DIR = path.join(ROOT, 'docs/audits/phase1c');

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchWithRetry(url: string, attempts = 3): Promise<Buffer> {
  // Prefer high-res 1600px Wikimedia thumb fallback if original triggers 429, or original first
  for (let i = 1; i <= attempts; i++) {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'IDEMO-Travel-Concierge-SelfHost/1.0 (https://idemo.travel; editorial@idemo.travel)',
      },
    });
    if (res.ok) {
      return Buffer.from(await res.arrayBuffer());
    }
    if (res.status === 429 || res.status >= 500) {
      console.log(`  HTTP ${res.status} on attempt ${i}, backing off ${i * 2500}ms...`);
      await sleep(i * 2500);
      continue;
    }
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  throw new Error(`Failed after ${attempts} attempts: ${url}`);
}

async function resolveFreshCommonsUrl(fileTitle: string): Promise<{ downloadUrl: string; thumb1600Url: string }> {
  const apiUrl =
    `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(fileTitle)}` +
    `&prop=imageinfo&iiprop=url|size&iiurlwidth=1600&format=json`;
  const res = await fetch(apiUrl, {
    headers: { 'User-Agent': 'IDEMO-Travel-Concierge-SelfHost/1.0 (https://idemo.travel)' },
  });
  if (!res.ok) throw new Error(`API HTTP ${res.status} for ${fileTitle}`);
  const data = await res.json();
  const page = Object.values(data?.query?.pages || {})[0] as any;
  const ii = page?.imageinfo?.[0];
  if (!ii) throw new Error(`No imageinfo for ${fileTitle}`);
  return {
    downloadUrl: ii.url,
    thumb1600Url: ii.thumburl || ii.url,
  };
}

async function main() {
  fs.mkdirSync(OUT_MEDIA_DIR, { recursive: true });
  fs.mkdirSync(OUT_AUDIT_DIR, { recursive: true });

  const tmpDir = '/tmp/p1c_trackA';
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });

  const bp = JSON.parse(fs.readFileSync(BLUEPRINT_PATH, 'utf8'));
  const items: any[] = bp.phase1CExecutionTracks.trackA_selfHostApprovedCommons.items;

  // Deduplicate downloads by commonsFileTitle (e.g. 108 & EC-009 share Reka Gradac)
  const fileCache = new Map<string, { rawPath: string; sourceUsed: string }>();
  const manifestEntries: any[] = [];
  const tiles: string[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const targetWebp = path.join(OUT_MEDIA_DIR, item.targetFilename);
    console.log(`[${i + 1}/${items.length}] ${item.id} (${item.commonsFileTitle}) -> ${item.targetFilename}`);

    let rawPath: string;
    if (fileCache.has(item.commonsFileTitle)) {
      rawPath = fileCache.get(item.commonsFileTitle)!.rawPath;
      console.log('  Reusing already-downloaded verified source file.');
    } else {
      await sleep(700);
      const { downloadUrl, thumb1600Url } = await resolveFreshCommonsUrl(item.commonsFileTitle);
      await sleep(700);
      // Download 1600px Wikimedia render first (fast, lightweight, avoids massive 20MB originals), fallback to full original
      let buf: Buffer;
      let usedUrl = thumb1600Url;
      try {
        buf = await fetchWithRetry(thumb1600Url, 3);
      } catch {
        console.log('  Falling back to original full-res URL...');
        await sleep(1500);
        usedUrl = downloadUrl;
        buf = await fetchWithRetry(downloadUrl, 3);
      }
      rawPath = path.join(tmpDir, `src_${i}.jpg`);
      fs.writeFileSync(rawPath, buf);
      fileCache.set(item.commonsFileTitle, { rawPath, sourceUsed: usedUrl });
    }

    // Convert to clean landscape WebP: auto-orient, strip EXIF, resize max 1600px wide, q=86
    execSync(
      `convert "${rawPath}[0]" -auto-orient -strip -resize "1600x1200>" -quality 86 -define webp:method=6 "${targetWebp}"`
    );

    const dims = execSync(`identify -format "%wx%h" "${targetWebp}"`).toString().trim();
    const [w, h] = dims.split('x').map(Number);
    const bytes = fs.statSync(targetWebp).size;
    const sha256 = crypto.createHash('sha256').update(fs.readFileSync(targetWebp)).digest('hex');

    if (!w || !h || w < 1000 || bytes < 10000) {
      throw new Error(`Integrity check failed for ${item.targetFilename}: ${dims}, ${bytes} bytes`);
    }

    // Build verification contact tile
    const tilePath = path.join(tmpDir, `tile_${String(i + 1).padStart(2, '0')}.png`);
    const lbl1 = `${item.id} | ${w}x${h} | ${(bytes / 1024).toFixed(0)}KB`;
    const lbl2 = `${item.title.slice(0, 36)}`.replace(/["'\\`]/g, '');
    execSync(
      `convert "${targetWebp}" -resize 360x220^ -gravity center -extent 360x220 ` +
        `-background "#1E3A2A" -gravity south -splice 0x42 ` +
        `-fill "#FAF9F5" -font /usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf -pointsize 12 -annotate +0+22 "${lbl1}" ` +
        `-fill "#D9E7DF" -font /usr/share/fonts/truetype/dejavu/DejaVuSans.ttf -pointsize 10 -annotate +0+7 "${lbl2}" ` +
        `"${tilePath}"`
    );
    tiles.push(tilePath);

    manifestEntries.push({
      id: item.id,
      title: item.title,
      batch: item.batch,
      localPublicPath: `/media/serbia-curated/${item.targetFilename}`,
      supabaseStorageObjectPath: `media/serbia-curated/${item.targetFilename}`,
      supabasePublicCdnUrl: `https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/${item.targetFilename}`,
      width: w,
      height: h,
      aspectRatio: Number((w / h).toFixed(2)),
      sizeBytes: bytes,
      sha256,
      provenance: {
        source: 'Wikimedia Commons (Self-Hosted in IDEMO Storage)',
        commonsFileTitle: item.commonsFileTitle,
        commonsSourcePage: item.commonsSourcePage,
        author: item.author,
        license: item.license,
        attributionText: `Photo: ${item.author} (${item.license}), via Wikimedia Commons`,
        approvingHuman: 'Creator (office@idemo.group)',
        approvalPhase: `Phase 1B ${item.batch} & Phase 1C Track A`,
      },
    });
  }

  const verifySheet = path.join(OUT_AUDIT_DIR, 'trackA_selfhosted_verification_sheet.png');
  execSync(
    `montage ${tiles.map((t) => `"${t}"`).join(' ')} -tile 4x -geometry +8+8 -background "#ffffff" "${verifySheet}"`
  );

  const manifest = {
    phase: 'Phase 1C — Track A Self-Hosted Commons Media Manifest',
    generatedAt: new Date().toISOString(),
    totalAssets: manifestEntries.length,
    uniqueSourceFiles: fileCache.size,
    verificationSheet: path.relative(ROOT, verifySheet),
    assets: manifestEntries,
  };

  fs.writeFileSync(
    path.join(OUT_AUDIT_DIR, 'trackA_selfhosted_manifest.json'),
    JSON.stringify(manifest, null, 2),
    'utf8'
  );
  console.log(`\nSUCCESS! All ${manifestEntries.length} Track A WebP assets downloaded, verified, and saved to public/media/serbia-curated/.`);
}

main();
