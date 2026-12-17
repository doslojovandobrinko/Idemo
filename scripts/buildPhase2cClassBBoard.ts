/**
 * IDEMO Serbia — Phase 2C Class B (Authentic Darkroom Enhancement) Bulk Visual Approval Board Builder
 * Strictly NON-GENERATIVE authentic photography enhancement (provenance: 'enhanced').
 * Strictly PREVIEW ONLY (publicationAuthorised: false) until explicit Creator authorisation.
 * Attribution: Creator (office@idemo.group).
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

interface ClassBItem {
  id: string;
  title: string;
  subtitle: string;
  surface: string;
  category: string;
  priority: string;
  aspectRatio: string;
  phase1Score: number;
  estimatedScoreAfter: number;
  currentOriginalUrl: string;
  currentFilename: string;
  proposedPreviewUrl: string;
  proposedMasterUrl: string;
  darkroomNotes: string;
  auditFlag?: {
    level: 'critical' | 'note';
    headline: string;
    detail: string;
  };
  version: string;
}

const ITEMS: ClassBItem[] = [
  {
    id: '105',
    title: 'The Hidden Canyon Road (Jerma Gorge)',
    subtitle: 'Jerma Gorge · Limestone Cliffs & Rapids',
    surface: 'Explore / Recommendation',
    category: 'Nature',
    priority: 'P2-HIGH',
    aspectRatio: '4:3',
    phase1Score: 82,
    estimatedScoreAfter: 95,
    currentOriginalUrl: '/docs/audits/phase2c/class_b/originals/jerma_gorge_canyon_road.webp',
    currentFilename: 'jerma_gorge_canyon_road.webp',
    proposedPreviewUrl: '/docs/audits/phase2c/class_b/previews/cb_08_105_jerma_gorge_canyon_master.webp',
    proposedMasterUrl: '/docs/audits/phase2c/class_b/masters/cb_08_105_jerma_gorge_canyon_master.jpg',
    darkroomNotes: 'Clean 4:3 crop centering the sunlit limestone cliff & rushing canyon rapids, subtle mossy shadow lift, filmic highlight control, and crisp micro-contrast.',
    version: 'v1',
  },
  {
    id: 'F1-02',
    title: 'Midžor High-Peak Summit Ridge',
    subtitle: 'Stara Planina · 2,169 m Summit Dome',
    surface: 'Explore / Recommendation',
    category: 'Nature',
    priority: 'P2-HIGH',
    aspectRatio: '4:3',
    phase1Score: 83,
    estimatedScoreAfter: 94,
    currentOriginalUrl: '/docs/audits/phase2c/class_b/originals/midzor_stara_planina.webp',
    currentFilename: 'midzor_stara_planina.webp',
    proposedPreviewUrl: '/docs/audits/phase2c/class_b/previews/cb_09_f102_midzor_stara_planina_master.webp',
    proposedMasterUrl: '/docs/audits/phase2c/class_b/masters/cb_09_f102_midzor_stara_planina_master.jpg',
    darkroomNotes: 'Refined 4:3 framing, deep alpine sky tonal balance, warm sunlit highland meadow grass & dwarf juniper, and crisp atmospheric clarity.',
    version: 'v1',
  },
  {
    id: '107',
    title: 'The Turquoise Spring Journey (Krupaj Spring + Eastern Serbia)',
    subtitle: 'Homolje · Mossy Travertine Weir & Karst Pool',
    surface: 'Explore / Recommendation',
    category: 'Nature',
    priority: 'P2-HIGH',
    aspectRatio: '4:3',
    phase1Score: 76,
    estimatedScoreAfter: 92,
    currentOriginalUrl: '/docs/audits/phase2c/class_b/originals/krupaj_spring_homolje.webp',
    currentFilename: 'krupaj_spring_homolje.webp',
    proposedPreviewUrl: '/docs/audits/phase2c/class_b/previews/cb_06_107_krupaj_spring_homolje_master.webp',
    proposedMasterUrl: '/docs/audits/phase2c/class_b/masters/cb_06_107_krupaj_spring_homolje_master.jpg',
    darkroomNotes: 'Tightened 4:3 crop removing the distracting lower-left wooden planks & tied rope; filmic waterfall highlight rolloff, natural mineral turquoise water (zero neon), and lifted canopy shadows.',
    version: 'v1',
  },
  {
    id: '112',
    title: 'Serbia’s Unexpected Hills (Zagajička Hills)',
    subtitle: 'Banat · Undulating Sand-Loess Hills (4:3 Card)',
    surface: 'Explore / Recommendation',
    category: 'Nature',
    priority: 'P2-HIGH',
    aspectRatio: '4:3',
    phase1Score: 74,
    estimatedScoreAfter: 91,
    currentOriginalUrl: '/docs/audits/phase2c/class_b/originals/zagajicka_hills.jpg',
    currentFilename: 'zagajicka_hills.jpg',
    proposedPreviewUrl: '/docs/audits/phase2c/class_b/previews/cb_01_112_zagajicka_hills_4x3_master.webp',
    proposedMasterUrl: '/docs/audits/phase2c/class_b/masters/cb_01_112_zagajicka_hills_4x3_master.jpg',
    darkroomNotes: 'Fixed EXIF 90° sideways orientation, cropped out busy upper-sky contrails into a balanced 4:3 leading-line composition, and applied warm golden-afternoon Banat tonal grading.',
    version: 'v1',
  },
  {
    id: 'EC-010 (Gallery #1)',
    title: 'Forest Traditions — Gallery #1 (Zagajička Hills)',
    subtitle: 'Banat · Panoramic 16:10 Dune Horizon',
    surface: 'Editorial Collection',
    category: 'Editorial Collection',
    priority: 'P3-MEDIUM',
    aspectRatio: '16:10',
    phase1Score: 74,
    estimatedScoreAfter: 91,
    currentOriginalUrl: '/docs/audits/phase2c/class_b/originals/zagajicka_hills.jpg',
    currentFilename: 'zagajicka_hills.jpg',
    proposedPreviewUrl: '/docs/audits/phase2c/class_b/previews/cb_02_ec010_zagajicka_hills_16x10_master.webp',
    proposedMasterUrl: '/docs/audits/phase2c/class_b/masters/cb_02_ec010_zagajicka_hills_16x10_master.jpg',
    darkroomNotes: 'Upright EXIF correction + wide 16:10 panoramic dune horizon crop emphasizing rhythmic Banat hill contours and warm late-day light.',
    version: 'v1',
  },
  {
    id: 'F1-07',
    title: 'Divčibare Twin Peaks Trail',
    subtitle: 'Maljen Mountain · Highland Conifer Overlook',
    surface: 'Explore / Recommendation',
    category: 'Nature',
    priority: 'P3-MEDIUM',
    aspectRatio: '4:3',
    phase1Score: 78,
    estimatedScoreAfter: 89,
    currentOriginalUrl: '/docs/audits/phase2c/class_b/originals/divcibare_maljen_trail.webp',
    currentFilename: 'divcibare_maljen_trail.webp',
    proposedPreviewUrl: '/docs/audits/phase2c/class_b/previews/cb_07_f107_divcibare_maljen_master.webp',
    proposedMasterUrl: '/docs/audits/phase2c/class_b/masters/cb_07_f107_divcibare_maljen_master.jpg',
    darkroomNotes: 'Non-generative atmospheric dehaze via tonal S-curve, clean silvery-slate overcast sky with warm horizon break preserved, richer conifer greens, and crisp 4:3 framing.',
    version: 'v1',
  },
  {
    id: 'F1-04',
    title: 'Rajac Alpine Meadow Circuit',
    subtitle: 'Suvobor / Rajac · Traditional Kosidba Meadow',
    surface: 'Explore / Recommendation',
    category: 'Nature',
    priority: 'P2-HIGH',
    aspectRatio: '4:3',
    phase1Score: 56,
    estimatedScoreAfter: 83,
    currentOriginalUrl: '/docs/audits/phase2c/class_b/originals/rajac_meadow_trail.webp',
    currentFilename: 'rajac_meadow_trail.webp',
    proposedPreviewUrl: '/docs/audits/phase2c/class_b/previews/cb_04_f104_rajac_meadow_kosidba_master.webp',
    proposedMasterUrl: '/docs/audits/phase2c/class_b/masters/cb_04_f104_rajac_meadow_kosidba_master.jpg',
    darkroomNotes: 'Cropped out the cluttered row of parked cars & spectator banners along the upper ridge to focus cleanly on the traditional Rajac scythe-mowers in folk attire, with warm daylight color & clarity polish.',
    auditFlag: {
      level: 'note',
      headline: 'EDITORIAL NOTE — FESTIVAL VS SCENIC HIKING TRAIL',
      detail: 'The authentic original shows the iconic Kosidba na Rajcu hay-mowing festival rather than an empty alpine hiking trail. Approve if you want this authentic Rajac cultural scene, or select RECLASSIFY / COMMENT if you prefer a serene hiking meadow vista.',
    },
    version: 'v1',
  },
  {
    id: '161',
    title: 'Babina Reka Ethno Estate (Lazarevac)',
    subtitle: 'Trbušnica / Lazarevac · Footbridge & Lake',
    surface: 'Explore / Recommendation',
    category: 'Gastronomy, Travel',
    priority: 'P2-HIGH',
    aspectRatio: '4:3',
    phase1Score: 67,
    estimatedScoreAfter: 80,
    currentOriginalUrl: '/docs/audits/phase2c/class_b/originals/babina_reka.jpg',
    currentFilename: 'babina_reka.jpg',
    proposedPreviewUrl: '/docs/audits/phase2c/class_b/previews/cb_05_161_babina_reka_ethno_master.webp',
    proposedMasterUrl: '/docs/audits/phase2c/class_b/masters/cb_05_161_babina_reka_ethno_master.jpg',
    darkroomNotes: 'Tight editorial 4:3 crop eliminating the jagged foreground fence posts and lower-left clutter while framing the wooden footbridge, lake, twin oak barrels, and ethno cottages with warm tonal grading.',
    auditFlag: {
      level: 'note',
      headline: 'SEASONAL NOTE — WINTER PHOTO (HOST KIT OPTIONAL)',
      detail: 'Significant improvement over the original crop, though still an off-season winter overcast shot. Approve as an immediate authentic upgrade, or mark RECLASSIFY CLASS D to request official lush summer photos from Babina Reka.',
    },
    version: 'v1',
  },
  {
    id: '156',
    title: 'Perkov Salaš (Neradin, Fruška Gora)',
    subtitle: 'Neradin Village · AUDIT EXCEPTION FLAGGED',
    surface: 'Explore / Recommendation',
    category: 'Gastronomy, Travel',
    priority: 'P1-CRITICAL',
    aspectRatio: '4:3',
    phase1Score: 36,
    estimatedScoreAfter: 44,
    currentOriginalUrl: '/docs/audits/phase2c/class_b/originals/perkov_salas_neradin.jpg',
    currentFilename: 'perkov_salas_neradin.jpg',
    proposedPreviewUrl: '/docs/audits/phase2c/class_b/previews/cb_03_156_perkov_salas_flagged_master.webp',
    proposedMasterUrl: '/docs/audits/phase2c/class_b/masters/cb_03_156_perkov_salas_flagged_master.jpg',
    darkroomNotes: 'Light tonal/highlight balance and 4:3 crop applied for audit transparency only — cannot fix wrong subject matter non-generatively.',
    auditFlag: {
      level: 'critical',
      headline: 'RECOMMENDED ACTION: RECLASSIFY TO CLASS D (OFFICIAL HOST PHOTO)',
      detail: 'Visual inspection confirmed that perkov_salas_neradin.jpg depicts a two-story Neradin village school building behind a concrete utility pole and power lines — NOT Perkov Salaš. Do NOT approve this enhanced crop; select RECLASSIFY TO CLASS D so we request official photography directly from Perkov Salaš.',
    },
    version: 'v1',
  },
];

function sha256File(relUrl: string): string {
  const fp = path.join(process.cwd(), relUrl.replace(/^\//, ''));
  return crypto.createHash('sha256').update(fs.readFileSync(fp)).digest('hex');
}

function fileKb(relUrl: string): number {
  const fp = path.join(process.cwd(), relUrl.replace(/^\//, ''));
  return Math.round(fs.statSync(fp).size / 1024);
}

const enriched = ITEMS.map((it) => ({
  ...it,
  sha256: sha256File(it.proposedPreviewUrl),
  previewKb: fileKb(it.proposedPreviewUrl),
  provenance: 'enhanced',
  publicationStatus: 'UNPUBLISHED_PREVIEW_ONLY',
}));

const outDir = path.join(process.cwd(), 'docs/audits/phase2c/class_b');
fs.mkdirSync(outDir, { recursive: true });

// 1. Write Class B Progress Register JSON
const register = {
  phase: 'PHASE_2C_CLASS_B_DARKROOM_ENHANCEMENT',
  updatedAt: new Date().toISOString(),
  approvingHumanDefault: 'Creator (office@idemo.group)',
  provenance: 'enhanced',
  generativeAiUsed: false,
  publicationAuthorised: false,
  totalItems: enriched.length,
  flaggedAuditExceptions: enriched.filter((x) => x.auditFlag?.level === 'critical').map((x) => x.id),
  items: enriched,
};
fs.writeFileSync(path.join(outDir, 'phase2c_class_b_register.json'), JSON.stringify(register, null, 2) + '\n', 'utf8');

// 2. Build HTML Board
function escHtml(s: string): string {
  return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

const cardsHtml = enriched
  .map((it, idx) => {
    const flagHtml = it.auditFlag
      ? `<div class="audit-flag ${it.auditFlag.level}">
          <div class="flag-title">${escHtml(it.auditFlag.headline)}</div>
          <div class="flag-body">${escHtml(it.auditFlag.detail)}</div>
        </div>`
      : '';
    return `
      <article class="g-card" data-id="${escHtml(it.id)}" data-cat="${escHtml(it.category)}" data-version="${escHtml(it.version)}" data-sha="${escHtml(it.sha256)}">
        <div class="card-head">
          <label class="chk-wrap">
            <input type="checkbox" class="item-chk" data-id="${escHtml(it.id)}" />
            <span class="badge-id">${escHtml(it.id)}</span>
          </label>
          <span class="badge-meta">${escHtml(it.aspectRatio)} · ${escHtml(it.surface)}</span>
          <span class="badge-score">P1 ${it.phase1Score} → <strong>${it.estimatedScoreAfter}/100</strong></span>
          <span class="status-pill" data-status-for="${escHtml(it.id)}">AWAITING REVIEW</span>
        </div>
        <div class="card-title-row">
          <h3>${idx + 1}. ${escHtml(it.title)}</h3>
          <div class="card-sub">${escHtml(it.subtitle)} · <code>${escHtml(it.currentFilename)}</code> · Non-Generative Darkroom (${it.previewKb} KB WebP)</div>
        </div>
        ${flagHtml}
        <div class="compare-grid">
          <div class="img-box">
            <div class="img-label">CURRENT ORIGINAL</div>
            <img src="${escHtml(it.currentOriginalUrl)}" alt="Original ${escHtml(it.title)}" loading="lazy" onclick="openLightbox(this.src, 'CURRENT ORIGINAL — ${escHtml(it.id)} · ${escHtml(it.title)}')" />
          </div>
          <div class="img-box proposed">
            <div class="img-label">DARKROOM-ENHANCED PREVIEW (AUTHENTIC · ZERO AI)</div>
            <img src="${escHtml(it.proposedPreviewUrl)}" alt="Enhanced ${escHtml(it.title)}" loading="lazy" onclick="openLightbox(this.src, 'DARKROOM ENHANCED — ${escHtml(it.id)} · ${escHtml(it.title)}')" />
          </div>
          <div class="mobile-box">
            <div class="img-label">MOBILE CARD PREVIEW</div>
            <div class="mobile-card">
              <img src="${escHtml(it.proposedPreviewUrl)}" alt="Mobile ${escHtml(it.title)}" loading="lazy" />
              <div class="mobile-grad"></div>
              <div class="mobile-meta">
                <div class="m-cat">${escHtml(it.category.toUpperCase())}</div>
                <div class="m-title">${escHtml(it.title)}</div>
              </div>
            </div>
          </div>
        </div>
        <div class="darkroom-note"><strong>Darkroom Adjustments:</strong> ${escHtml(it.darkroomNotes)}</div>
        <div class="card-actions">
          <button type="button" class="btn-act btn-approve" data-act="APPROVE" data-id="${escHtml(it.id)}">✓ Approve</button>
          <button type="button" class="btn-act btn-keep" data-act="KEEP_ORIGINAL" data-id="${escHtml(it.id)}">↩ Keep Original</button>
          <button type="button" class="btn-act btn-reclass" data-act="RECLASSIFY_CLASS_D" data-id="${escHtml(it.id)}">⚑ Reclassify Class D (Host Photo)</button>
          <button type="button" class="btn-act btn-rework" data-act="REWORK" data-id="${escHtml(it.id)}">↻ Rework Grade / Crop</button>
          <button type="button" class="btn-act btn-clear" data-act="" data-id="${escHtml(it.id)}">Clear</button>
          <span class="action-status" data-action-status="1">Not yet decided</span>
        </div>
        <div class="comment-row">
          <input type="text" class="comment-input" data-comment-for="${escHtml(it.id)}" placeholder="Optional Creator instructions for ${escHtml(it.id)} (e.g. brighter highlights, wider crop, request host kit)..." />
        </div>
      </article>`;
  })
  .join('\n');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>IDEMO Serbia — Phase 2C Class B Authentic Darkroom Visual Approval Board (9/9)</title>
<style>
  :root {
    --bg: #F6F4EE; --card: #FFFFFF; --ink: #1D1F19; --muted: #5C5E56;
    --border: #DDD8CC; --oxblood: #800020; --green: #166534; --green-solid: #16A34A; --green-bg: #DCFCE7;
    --amber: #92400E; --amber-solid: #D97706; --amber-bg: #FEF3C7; --red: #991B1B; --red-solid: #DC2626; --red-bg: #FEE2E2;
    --blue: #1E40AF; --blue-solid: #2563EB; --blue-bg: #DBEAFE;
  }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Inter', sans-serif; background: var(--bg); color: var(--ink); line-height: 1.45; }
  header { position: sticky; top: 0; z-index: 40; background: #1D1F19; color: #FAF9F5; padding: 14px 20px; border-bottom: 3px solid var(--oxblood); }
  .head-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
  h1 { margin: 0; font-size: 18px; letter-spacing: 0.02em; }
  .sub-meta { font-size: 12px; color: #CFCBC0; margin-top: 2px; }
  .counters { display: flex; flex-wrap: wrap; gap: 8px; font-size: 12px; }
  .pill { padding: 4px 10px; border-radius: 999px; font-weight: 700; background: #2D3028; color: #FAF9F5; }
  .pill.ok { background: #14532D; color: #BBF7D0; }
  .pill.exc { background: #7C2D12; color: #FED7AA; }
  .pill.pend { background: #3F3F46; color: #E4E4E7; }
  .bulk-bar { margin-top: 10px; padding-top: 10px; border-top: 1px solid #35382F; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .bulk-bar button { border: none; border-radius: 8px; padding: 8px 13px; font-size: 12px; font-weight: 700; cursor: pointer; min-height: 36px; }
  .b-approve { background: #16A34A; color: #fff; }
  .b-except { background: #0284C7; color: #fff; }
  .b-keep { background: #D97706; color: #fff; }
  .b-reclass { background: #B91C1C; color: #fff; }
  .b-export { background: var(--oxblood); color: #fff; margin-left: auto; }
  .b-sel { background: #3A3D34; color: #FAF9F5; }
  main { max-width: 1360px; margin: 20px auto; padding: 0 16px 60px; display: grid; gap: 18px; }
  .banner { background: #FFFDF8; border: 1px solid var(--border); border-left: 4px solid var(--oxblood); border-radius: 12px; padding: 14px 16px; font-size: 13px; }
  .g-card { background: var(--card); border: 2px solid var(--border); border-radius: 14px; padding: 16px; box-shadow: 0 2px 10px rgba(0,0,0,0.03); transition: border-color 0.15s ease, box-shadow 0.15s ease; }
  .g-card.dec-APPROVE { border-color: var(--green-solid); box-shadow: 0 0 0 3px rgba(22,163,74,0.16); background: #FBFFFC; }
  .g-card.dec-KEEP_ORIGINAL { border-color: var(--amber-solid); box-shadow: 0 0 0 3px rgba(217,119,6,0.14); }
  .g-card.dec-RECLASSIFY_CLASS_D { border-color: var(--red-solid); box-shadow: 0 0 0 3px rgba(220,38,38,0.14); }
  .g-card.dec-REWORK { border-color: var(--blue-solid); box-shadow: 0 0 0 3px rgba(37,99,235,0.14); }
  .card-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 8px; }
  .chk-wrap { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; }
  .badge-id { background: #1D1F19; color: #fff; font-weight: 800; font-size: 12px; padding: 3px 9px; border-radius: 6px; }
  .badge-meta { font-size: 12px; color: var(--muted); font-weight: 600; }
  .badge-score { font-size: 12px; background: #F1EFE8; padding: 3px 8px; border-radius: 6px; }
  .status-pill { margin-left: auto; font-size: 11px; font-weight: 800; padding: 4px 10px; border-radius: 999px; background: #EFECE4; color: #555; }
  .status-pill.APPROVE { background: var(--green-solid); color: #fff; }
  .status-pill.KEEP_ORIGINAL { background: var(--amber-solid); color: #fff; }
  .status-pill.RECLASSIFY_CLASS_D { background: var(--red-solid); color: #fff; }
  .status-pill.REWORK { background: var(--blue-solid); color: #fff; }
  .card-title-row h3 { margin: 0; font-size: 17px; }
  .card-sub { font-size: 12px; color: var(--muted); margin-top: 2px; }
  .audit-flag { margin: 10px 0; padding: 10px 12px; border-radius: 10px; font-size: 12.5px; }
  .audit-flag.critical { background: var(--red-bg); border: 1px solid #FCA5A5; color: #7F1D1D; }
  .audit-flag.note { background: var(--amber-bg); border: 1px solid #FCD34D; color: #78350F; }
  .flag-title { font-weight: 800; margin-bottom: 2px; }
  .compare-grid { display: grid; grid-template-columns: 1fr 1fr 220px; gap: 12px; margin-top: 10px; align-items: start; }
  @media (max-width: 960px) { .compare-grid { grid-template-columns: 1fr; } }
  .img-box, .mobile-box { background: #F8F7F3; border: 1px solid var(--border); border-radius: 10px; padding: 8px; }
  .img-box.proposed { border-color: #1D1F19; }
  .img-label { font-size: 10px; font-weight: 800; letter-spacing: 0.06em; color: var(--muted); margin-bottom: 6px; }
  .img-box img { width: 100%; height: 270px; object-fit: contain; background: #111; border-radius: 6px; cursor: zoom-in; display: block; }
  .mobile-card { position: relative; width: 100%; height: 270px; border-radius: 12px; overflow: hidden; background: #111; }
  .mobile-card img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .mobile-grad { position: absolute; inset: 0; background: linear-gradient(to top, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.12) 48%, transparent 100%); }
  .mobile-meta { position: absolute; left: 10px; right: 10px; bottom: 10px; color: #fff; }
  .m-cat { font-size: 9px; font-weight: 800; letter-spacing: 0.08em; opacity: 0.85; }
  .m-title { font-size: 13px; font-weight: 700; line-height: 1.25; margin-top: 2px; }
  .darkroom-note { margin-top: 10px; font-size: 12.5px; color: #363830; background: #F9F8F4; padding: 8px 10px; border-radius: 8px; }
  .card-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 12px; }
  .btn-act { border: 1px solid var(--border); background: #fff; color: var(--ink); border-radius: 8px; padding: 8px 13px; font-size: 12px; font-weight: 800; cursor: pointer; min-height: 36px; transition: background 0.12s ease, color 0.12s ease, border-color 0.12s ease; }
  .btn-approve:hover { background: var(--green-bg); border-color: var(--green-solid); color: var(--green); }
  .btn-keep:hover { background: var(--amber-bg); border-color: var(--amber-solid); color: var(--amber); }
  .btn-reclass:hover { background: var(--red-bg); border-color: var(--red-solid); color: var(--red); }
  .btn-rework:hover { background: var(--blue-bg); border-color: var(--blue-solid); color: var(--blue); }
  .btn-act.act-APPROVE, .btn-act.act-APPROVE:hover { background: var(--green-solid); border-color: var(--green); color: #fff; box-shadow: 0 2px 6px rgba(22,163,74,0.3); }
  .btn-act.act-KEEP_ORIGINAL, .btn-act.act-KEEP_ORIGINAL:hover { background: var(--amber-solid); border-color: var(--amber); color: #fff; box-shadow: 0 2px 6px rgba(217,119,6,0.3); }
  .btn-act.act-RECLASSIFY_CLASS_D, .btn-act.act-RECLASSIFY_CLASS_D:hover { background: var(--red-solid); border-color: var(--red); color: #fff; box-shadow: 0 2px 6px rgba(220,38,38,0.3); }
  .btn-act.act-REWORK, .btn-act.act-REWORK:hover { background: var(--blue-solid); border-color: var(--blue); color: #fff; box-shadow: 0 2px 6px rgba(37,99,235,0.3); }
  .action-status { margin-left: auto; font-size: 11.5px; font-weight: 800; color: var(--muted); }
  .action-status.APPROVE { color: var(--green); }
  .action-status.KEEP_ORIGINAL { color: var(--amber); }
  .action-status.RECLASSIFY_CLASS_D { color: var(--red); }
  .action-status.REWORK { color: var(--blue); }
  .comment-row { margin-top: 8px; }
  .comment-input { width: 100%; border: 1px solid var(--border); border-radius: 8px; padding: 8px 10px; font-size: 12.5px; }
  .lightbox { display: none; position: fixed; inset: 0; z-index: 999; background: rgba(0,0,0,0.92); align-items: center; justify-content: center; flex-direction: column; padding: 20px; }
  .lightbox.open { display: flex; }
  .lightbox img { max-width: 94vw; max-height: 84vh; object-fit: contain; border-radius: 8px; }
  .lb-cap { color: #FAF9F5; margin-top: 10px; font-size: 13px; font-weight: 600; }
  .toast { position: fixed; bottom: 20px; right: 20px; background: #1D1F19; color: #fff; padding: 12px 16px; border-radius: 10px; font-size: 13px; font-weight: 700; display: none; z-index: 1000; box-shadow: 0 8px 24px rgba(0,0,0,0.28); }
  #exportBox { display: none; margin-top: 16px; background: #1D1F19; color: #E5E7EB; padding: 14px; border-radius: 12px; }
  #exportBox textarea { width: 100%; height: 220px; background: #111; color: #86EFAC; border: 1px solid #374151; border-radius: 8px; padding: 10px; font-family: monospace; font-size: 12px; }
</style>
</head>
<body>
<header>
  <div class="head-top">
    <div>
      <h1>IDEMO SERBIA — PHASE 2C CLASS B: AUTHENTIC DARKROOM ENHANCEMENT BOARD (9/9)</h1>
      <div class="sub-meta">Provenance: <strong>enhanced</strong> (100% authentic original pixels · Zero AI generation) · Approving Human: <strong>Creator (office@idemo.group)</strong> · Status: <strong>UNPUBLISHED PREVIEW ONLY</strong></div>
    </div>
    <div class="counters">
      <span class="pill ok" id="cntApprove">Approved: 0</span>
      <span class="pill exc" id="cntExc">Exceptions / Reclassify / Rework: 0</span>
      <span class="pill pend" id="cntPend">Pending: 9</span>
      <span class="pill" id="cntSel">Selected: 0</span>
    </div>
  </div>
  <div class="bulk-bar">
    <button type="button" class="b-sel" onclick="toggleSelectAll(true)">Select All</button>
    <button type="button" class="b-sel" onclick="toggleSelectAll(false)">Clear Selection</button>
    <button type="button" class="b-approve" onclick="bulkApproveAll()">✓ Approve All (9)</button>
    <button type="button" class="b-except" onclick="bulkApproveExceptSelected()">✓ Approve All Except Selected</button>
    <button type="button" class="b-keep" onclick="bulkSetSelected('KEEP_ORIGINAL')">↩ Keep Original (Selected)</button>
    <button type="button" class="b-reclass" onclick="bulkSetSelected('RECLASSIFY_CLASS_D')">⚑ Reclassify Class D (Selected)</button>
    <button type="button" class="b-export" onclick="exportDecisions()">📋 Copy Decisions JSON</button>
  </div>
</header>

<main>
  <div class="banner">
    <strong>Zero-AI Authentic Darkroom Pass (Class B — 9 Assignments):</strong> Every preview uses 100% authentic pixels from the existing original photography — enhanced exclusively via EXIF orientation repair, editorial cropping, filmic tonal curves, balanced white balance, and subtle sharpening.
    <strong>Note on ID 156 (Perkov Salaš):</strong> Visual inspection confirmed the original file depicts a Neradin village school + utility pole rather than Perkov Salaš; check the box on <code>156</code> and use <em>Approve All Except Selected</em> (or click <em>Reclassify Class D</em> on 156) to keep it unpublished and route it to official host photography.
  </div>

  ${cardsHtml}

  <div id="exportBox">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
      <strong>Exported Class B Creator Decisions JSON (Paste back in chat):</strong>
      <button type="button" style="background:#16A34A;color:#fff;border:none;padding:6px 12px;border-radius:6px;cursor:pointer;font-weight:700;" onclick="copyTextarea()">Copy Again</button>
    </div>
    <textarea id="exportTa" readonly></textarea>
  </div>
</main>

<div class="lightbox" id="lb" onclick="this.classList.remove('open')">
  <img id="lbImg" src="" alt="" />
  <div class="lb-cap" id="lbCap"></div>
</div>
<div class="toast" id="toast"></div>

<script>
  const KEY = 'idemo_phase2c_class_b_decisions_v2';
  let state = { items: {}, lastBulkAction: null };
  try {
    const raw = localStorage.getItem(KEY) || localStorage.getItem('idemo_phase2c_class_b_decisions_v1');
    if (raw) state = JSON.parse(raw);
  } catch (e) {}
  if (!state || typeof state !== 'object') state = { items: {}, lastBulkAction: null };
  if (!state.items) state.items = {};

  let toastTimer = null;
  function toast(msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.style.display = 'block';
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.style.display = 'none'; }, 2400);
  }
  function persistState() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }
  function openLightbox(src, cap) {
    document.getElementById('lbImg').src = src;
    document.getElementById('lbCap').textContent = cap;
    document.getElementById('lb').classList.add('open');
  }
  function getCards() { return Array.from(document.querySelectorAll('.g-card')); }
  function findCardById(id) { return getCards().find(c => c.dataset.id === id) || null; }
  function getSelectedIds() { return Array.from(document.querySelectorAll('.item-chk:checked')).map(c => c.dataset.id); }

  function recordDecision(id, decision, via) {
    const card = findCardById(id);
    const prev = state.items[id] || {};
    if (!decision) { delete state.items[id]; return; }
    state.items[id] = {
      id,
      decision,
      provenance: 'enhanced',
      version: card ? card.dataset.version : 'v1',
      sha256: card ? card.dataset.sha : '',
      comment: prev.comment || '',
      decidedAt: new Date().toISOString(),
      decidedVia: via,
      approvingHuman: 'Creator (office@idemo.group)',
      unpublishedException: decision !== 'APPROVE'
    };
  }

  function formatLabel(dec) {
    if (!dec) return 'AWAITING REVIEW';
    return dec.replace(/_/g, ' ');
  }

  function setSingle(id, decision) {
    recordDecision(id, decision, 'INDIVIDUAL_CONTROL');
    save();
    toast(decision ? (formatLabel(decision) + ': ' + id) : ('Cleared decision: ' + id));
  }
  function setComment(id, val) {
    if (!state.items[id]) state.items[id] = { id, decision: '', comment: val };
    else state.items[id].comment = val;
    persistState();
  }
  function bulkApproveAll() {
    const ts = new Date().toISOString();
    getCards().forEach(c => recordDecision(c.dataset.id, 'APPROVE', 'BULK_APPROVE_ALL'));
    state.lastBulkAction = { action: 'APPROVE_ALL', at: ts, count: getCards().length };
    save();
    toast('Approved all 9 Class B items');
  }
  function bulkApproveExceptSelected() {
    const sel = new Set(getSelectedIds());
    const ts = new Date().toISOString();
    let app = 0;
    getCards().forEach(c => {
      const id = c.dataset.id;
      if (!sel.has(id)) {
        recordDecision(id, 'APPROVE', 'BULK_APPROVE_ALL_EXCEPT_SELECTED');
        app++;
      } else if (!state.items[id] || !state.items[id].decision || state.items[id].decision === 'APPROVE') {
        recordDecision(id, id === '156' ? 'RECLASSIFY_CLASS_D' : 'KEEP_ORIGINAL', 'SELECTED_EXCEPTION');
      }
    });
    state.lastBulkAction = { action: 'APPROVE_ALL_EXCEPT_SELECTED', at: ts, approved: app, excluded: sel.size };
    save();
    toast('Approved ' + app + ', kept ' + sel.size + ' selected as exception(s)');
  }
  function bulkSetSelected(decision) {
    const ids = getSelectedIds();
    if (!ids.length) { toast('Select at least one checkbox first'); return; }
    ids.forEach(id => recordDecision(id, decision, 'BULK_SELECTED_' + decision));
    save();
    toast('Marked ' + ids.length + ' selected item(s) as ' + formatLabel(decision));
  }
  function toggleSelectAll(val) {
    document.querySelectorAll('.item-chk').forEach(c => { c.checked = val; });
    render();
  }

  function save() {
    persistState();
    render();
  }
  function render() {
    let app = 0, exc = 0, pend = 0;
    getCards().forEach(c => {
      const id = c.dataset.id;
      const rec = state.items[id];
      const dec = rec && rec.decision ? rec.decision : '';
      c.classList.remove('dec-APPROVE','dec-KEEP_ORIGINAL','dec-RECLASSIFY_CLASS_D','dec-REWORK');
      if (dec) c.classList.add('dec-' + dec);

      const pill = c.querySelector('.status-pill');
      if (pill) {
        pill.className = 'status-pill' + (dec ? ' ' + dec : '');
        pill.textContent = formatLabel(dec);
      }

      const actStatus = c.querySelector('.action-status');
      if (actStatus) {
        actStatus.className = 'action-status' + (dec ? ' ' + dec : '');
        actStatus.textContent = dec ? ('Selected: ' + formatLabel(dec)) : 'Not yet decided';
      }

      c.querySelectorAll('.btn-act[data-act]').forEach(btn => {
        btn.classList.remove('act-APPROVE','act-KEEP_ORIGINAL','act-RECLASSIFY_CLASS_D','act-REWORK');
        if (dec && btn.dataset.act === dec) {
          btn.classList.add('act-' + dec);
        }
      });

      const inp = c.querySelector('.comment-input');
      if (inp && rec && rec.comment && inp.value !== rec.comment) inp.value = rec.comment;

      if (dec === 'APPROVE') app++;
      else if (dec) exc++;
      else pend++;
    });
    document.getElementById('cntApprove').textContent = 'Approved: ' + app;
    document.getElementById('cntExc').textContent = 'Exceptions / Reclassify / Rework: ' + exc;
    document.getElementById('cntPend').textContent = 'Pending: ' + pend;
    document.getElementById('cntSel').textContent = 'Selected: ' + getSelectedIds().length;
  }

  document.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest ? e.target.closest('.btn-act[data-id]') : null;
    if (!btn) return;
    setSingle(btn.dataset.id, btn.dataset.act || '');
  });

  document.addEventListener('input', (e) => {
    const inp = e.target && e.target.classList && e.target.classList.contains('comment-input') ? e.target : null;
    if (!inp) return;
    const card = inp.closest('.g-card');
    if (card) setComment(card.dataset.id, inp.value);
  });

  document.addEventListener('change', (e) => {
    if (e.target && e.target.classList && e.target.classList.contains('item-chk')) render();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const lb = document.getElementById('lb');
      if (lb) lb.classList.remove('open');
    }
  });

  function exportDecisions() {
    const payload = {
      phase: 'PHASE_2C_CLASS_B_CREATOR_DECISIONS',
      exportedAt: new Date().toISOString(),
      explicitApprovalRequired: true,
      approvingHuman: 'Creator (office@idemo.group)',
      lastBulkAction: state.lastBulkAction,
      individualRecords: state.items
    };
    const txt = JSON.stringify(payload, null, 2);
    document.getElementById('exportTa').value = txt;
    document.getElementById('exportBox').style.display = 'block';
    document.getElementById('exportBox').scrollIntoView({ behavior: 'smooth' });
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => toast('Decisions JSON copied to clipboard!')).catch(() => toast('Decisions JSON ready below'));
    } else {
      toast('Decisions JSON ready below');
    }
  }
  function copyTextarea() {
    const ta = document.getElementById('exportTa');
    ta.select();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(ta.value).catch(() => {});
    }
    toast('Copied!');
  }

  window.setSingle = setSingle;
  window.setComment = setComment;
  window.bulkApproveAll = bulkApproveAll;
  window.bulkApproveExceptSelected = bulkApproveExceptSelected;
  window.bulkSetSelected = bulkSetSelected;
  window.toggleSelectAll = toggleSelectAll;
  window.exportDecisions = exportDecisions;
  window.copyTextarea = copyTextarea;
  window.openLightbox = openLightbox;

  render();
</script>
</body>
</html>
`;

fs.writeFileSync(path.join(outDir, 'phase2c_class_b_visual_approval_board.html'), html, 'utf8');
console.log('CLASS_B_BOARD_AND_REGISTER_BUILT:', {
  totalItems: enriched.length,
  criticalAuditFlags: register.flaggedAuditExceptions,
  board: '/docs/audits/phase2c/class_b/phase2c_class_b_visual_approval_board.html',
  register: '/docs/audits/phase2c/class_b/phase2c_class_b_register.json',
});
