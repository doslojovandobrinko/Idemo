/**
 * IDEMO SERBIA — PHASE 1B (BATCH 4 — FINAL BATCH) EDITORIAL SCORING & VISUAL REVIEW GENERATOR
 *
 * Compiles all 36 final Serbia assignments (36 unique assets — achieving 160/160 = 100% visual
 * coverage of the entire Serbia media catalogue), 2 visually verified Wikimedia Commons candidates
 * (cached locally for reliable preview, to be self-hosted in IDEMO Storage in Phase 1C), and
 * tailored Editorial Photography Acquisition Briefs into:
 *   1. docs/audits/phase1b/batch4_editorial_results.json
 *   2. docs/audits/phase1b/batch4_scoring_register.csv
 *   3. docs/audits/phase1b/batch4_visual_editorial_review.html
 */

import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'docs/audits/phase1b');
const SHEET_DIR = path.join(OUT_DIR, 'sheets');

type EditorialTier = 'EXCEPTIONAL' | 'PREMIUM' | 'IMPROVE' | 'REPLACE';
type ReplacementType = 'RETAIN_CURRENT' | 'COMMONS_CANDIDATE' | 'ACQUISITION_BRIEF';

interface ReplacementProposal {
  type: ReplacementType;
  label: string;
  thumbUrl?: string;
  fullUrl?: string;
  sourcePageUrl?: string;
  fileTitle?: string;
  author?: string;
  license?: string;
  licenseUrl?: string;
  dimensions?: string;
  projectedScore?: number;
  sourceTier: string;
  rationale: string;
  briefDetails?: string;
}

interface EvaluatedAssignment {
  id: string;
  title: string;
  surface: string;
  category: string;
  bucket: string;
  tileIndex: number;
  filename: string;
  resolvedUrl: string;
  dimensions: string;
  aspectRatio: string;
  scoreAccuracy: number;
  scoreComposition: number;
  scoreEmotion: number;
  scoreBrand: number;
  scoreMobile: number;
  totalScore: number;
  tier: EditorialTier;
  visualCritique: string;
  editorialDecision: 'RETAIN' | 'UPGRADE' | 'REPLACE';
  priorityRank: number;
  replacement: ReplacementProposal;
}

// Locally cache verified Commons previews so the Creator's browser never hits Wikimedia 429
const PREVIEW_COPIES = [
  { src: '/tmp/p1b_b4_c2/B4C03.jpg', dst: path.join(SHEET_DIR, 'preview_b4_tara_rafting.jpg') },
  { src: '/tmp/p1b_b4_c2/B4C06.jpg', dst: path.join(SHEET_DIR, 'preview_b4_suva_planina.jpg') },
];
for (const cp of PREVIEW_COPIES) {
  if (fs.existsSync(cp.src)) fs.copyFileSync(cp.src, cp.dst);
}

const COMMONS = {
  TARA_RAFTING: {
    fileTitle: 'File:Tara River Rafting.JPG',
    thumbUrl: './sheets/preview_b4_tara_rafting.jpg',
    fullUrl: 'https://upload.wikimedia.org/wikipedia/commons/2/28/Tara_River_Rafting.JPG',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Tara_River_Rafting.JPG',
    author: 'Julian Nyča',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    dimensions: '2800×1867 (3:2)',
  },
  SUVA_PLANINA: {
    fileTitle: 'File:Trem Peak, Suva Planina 05.jpg',
    thumbUrl: './sheets/preview_b4_suva_planina.jpg',
    fullUrl: 'https://upload.wikimedia.org/wikipedia/commons/c/c0/Trem_Peak%2C_Suva_Planina_05.jpg',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Trem_Peak,_Suva_Planina_05.jpg',
    author: 'Viktorija Jovanonvic',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    dimensions: '3001×2001 (3:2)',
  },
};

function tierFor(score: number, acc: number): EditorialTier {
  if (acc === 0 || score < 70) return 'REPLACE';
  if (score < 80) return 'IMPROVE';
  if (score < 90) return 'PREMIUM';
  return 'EXCEPTIONAL';
}

function decisionFor(tier: EditorialTier): 'RETAIN' | 'UPGRADE' | 'REPLACE' {
  if (tier === 'REPLACE') return 'REPLACE';
  if (tier === 'IMPROVE') return 'UPGRADE';
  return 'RETAIN';
}

const EVAL_MAP: Record<
  string,
  {
    acc: number;
    comp: number;
    emo: number;
    brand: number;
    mob: number;
    critique: string;
    priority: number;
    replacement: ReplacementProposal;
  }
> = {
  // #01 — Special Hospital Čigota
  '24': {
    acc: 21, comp: 21, emo: 15, brand: 13, mob: 8,
    critique: 'Clean Alpine timber-and-glass clinic visualization with legible "SPECIJALNA BOLNICA ČIGOTA / ZLATIBOR SERBIA" signage; communicates medical-wellness authority well, though AI-generated rather than the actual Čigota Zlatibor building.',
    priority: 12,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Official Special Hospital Čigota (Zlatibor) architectural & wellness press photo',
      projectedScore: 89,
      sourceTier: 'Tier 1 — Official Partner Media Kit (Specijalna bolnica Čigota)',
      rationale: 'Because Čigota is a real named Serbian medical institution, replacing the AI facade with verified official hospital/wellness photography guarantees full visitor trust.',
      briefDetails: 'Request press-cleared sunlit exterior or renovated wellness-pool photograph directly from Specijalna bolnica Čigota Zlatibor (3:2 landscape, ≥2400px).',
    },
  },
  // #02 — Prolom Banja
  '61': {
    acc: 22, comp: 21, emo: 17, brand: 12, mob: 8,
    critique: 'Sunlit outdoor infinity thermal pool overlooking wooded Radan ridges with warm cedar deck and clean "PROLOM BANJA" signage. Attractive luxury spa presentation.',
    priority: 18,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Prolom Banja hero (80/100 Premium; optional Planinka press kit)',
      projectedScore: 80,
      sourceTier: 'Current Validated Asset',
      rationale: 'Warm editorial spa atmosphere and clear daylight framing suitable for mobile discovery.',
    },
  },
  // #03 — Čigota Zlatibor Metabolic Reset Program
  '88': {
    acc: 17, comp: 21, emo: 16, brand: 10, mob: 8,
    critique: 'Attractive snowy timber chalet wellness scene, BUT displays a fabricated commercial hotel logo reading "PINEA" on the façade — unrelated to Čigota Zlatibor.',
    priority: 7,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Authentic Zlatibor pine-plateau wellness / Čigota metabolic program photography',
      projectedScore: 88,
      sourceTier: 'Tier 1 — Official Čigota Program / Editorial Wellness Shoot',
      rationale: 'Removes fabricated "PINEA" brand confusion while showcasing Zlatibor’s crisp mountain air, Nordic walking trails, and real restorative care.',
      briefDetails: 'Shoot guided morning walk on Zlatibor golden pine trails or clean wellness lounge with mountain vista — zero fictional brand logos (3:2, ≥2400px).',
    },
  },
  // #04 — Sokobanja Respiratory & Herbal Recovery Retreat
  '90': {
    acc: 21, comp: 21, emo: 16, brand: 11, mob: 8,
    critique: 'Serene stone-and-timber mountain wellness garden evoking Aman restraint, slightly diminished by a synthetic garden sign literally reading "RESPIRATORY RECOVERY & HERBAL WELLNESS".',
    priority: 10,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Authentic Sokobanja Ozren pine sanctuary & natural Turkish bath (Amam) photography',
      projectedScore: 89,
      sourceTier: 'Tier 1 — Sokobanja Heritage & Wellness Shoot',
      rationale: 'Eliminates literal AI signage while showcasing Sokobanja’s real Ottoman thermal bathhouse (Amam) and forested Ozren mountain air.',
      briefDetails: 'Photograph tranquil Sokobanja stone wellness courtyard, Ozren forest thermal mist, or restored Amam stone vault without artificial signboards (3:2, ≥2400px).',
    },
  },
  // #05 — Apitherapy & Beehive-Air Recovery Retreats
  '93': {
    acc: 24, comp: 22, emo: 17, brand: 12, mob: 8,
    critique: 'Sunlit Scandinavian-oak wooden apiary pavilion overlooking forested Serbian hills with calm beehive-air inhalation — completely free of the garbled Cyrillic and cartoon hoses seen on card 53!',
    priority: 25,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Apitherapy Retreat hero (83/100 Premium)',
      projectedScore: 83,
      sourceTier: 'Current Validated Asset',
      rationale: 'Refined, serene Kinfolk/Aman wellness styling that communicates authentic apiary tranquility clearly on mobile.',
    },
  },
  // #06 — Longevity & Slow Aging Retreat — Fruška Gora
  '95': {
    acc: 24, comp: 22, emo: 18, brand: 12, mob: 8,
    critique: 'Tranquil twilight stone-and-timber retreat nestled on Fruška Gora’s forested hillside with a distant monastery dome on the ridge — exemplary understated quiet-luxury tone.',
    priority: 28,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Fruška Gora Longevity Retreat hero (84/100 Premium)',
      projectedScore: 84,
      sourceTier: 'Current Validated Asset',
      rationale: 'Captures Fruška Gora’s serene monastery-hill atmosphere and refined wellness aesthetic seamlessly.',
    },
  },
  // #07 — Kopaonik Mountain Resort
  '57': {
    acc: 25, comp: 22, emo: 18, brand: 12, mob: 8,
    critique: 'Magical blue-hour alpine village of snow-laden spruces, warm illuminated Kopaonik timber chalets, and glowing groomed slopes — strong winter-luxury desirability.',
    priority: 31,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Kopaonik Winter Resort hero (85/100 Premium)',
      projectedScore: 85,
      sourceTier: 'Current Validated Asset',
      rationale: 'High emotional pull, balanced twilight contrast, and authentic Kopaonik architectural character.',
    },
  },
  // #08 — Tara Forest Reset & Banjska Stena Hike
  '75': {
    acc: 26, comp: 22, emo: 18, brand: 12, mob: 8,
    critique: 'Sunbeams streaming through misty towering Tara spruce and beech forest along a mossy trail — meditative National Geographic Traveller atmosphere.',
    priority: 32,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Tara Forest Reset hero (86/100 Premium)',
      projectedScore: 86,
      sourceTier: 'Current Validated Asset',
      rationale: 'Pure forest immersion with restrained natural palette and crisp mobile readability.',
    },
  },
  // #09 — Durmitor Mountain & Black Lake Extension
  '77': {
    acc: 27, comp: 23, emo: 18, brand: 12, mob: 8,
    critique: 'Breathtaking mirror reflection of serrated Durmitor limestone peaks and dark spruce forest in glacial Black Lake (Crno Jezero). Accurate cross-border extension photography.',
    priority: 35,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Durmitor & Black Lake hero (88/100 Premium)',
      projectedScore: 88,
      sourceTier: 'Current Validated Asset',
      rationale: 'Iconic, serene, geographically unmistakable composition meeting Condé Nast Traveller standards.',
    },
  },
  // #10 — Drina Regatta Private River Experience
  '79': {
    acc: 24, comp: 21, emo: 18, brand: 12, mob: 8,
    critique: 'Intimate wooden riverfront dining raft gliding across the emerald Drina canyon walls — clearly signals "Private River Experience" rather than a crowded party float.',
    priority: 26,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Private Drina Float hero (83/100 Premium)',
      projectedScore: 83,
      sourceTier: 'Current Validated Asset',
      rationale: 'Captures private concierge luxury on the Drina River cleanly and memorably.',
    },
  },
  // #11 — Horseback Riding on Zlatibor Highlands
  '82': {
    acc: 25, comp: 22, emo: 18, brand: 12, mob: 8,
    critique: 'Warm golden-hour equestrian trail winding across open rolling Zlatibor meadows and layered Balkan ridges — genuinely aspirational outdoor editorial framing.',
    priority: 30,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Zlatibor Horseback hero (85/100 Premium)',
      projectedScore: 85,
      sourceTier: 'Current Validated Asset',
      rationale: 'Accurate highland topography, golden light, and high emotional appeal.',
    },
  },
  // #12 — Đerdap Danube Cycling Segments
  '83': {
    acc: 15, comp: 20, emo: 15, brand: 10, mob: 7,
    critique: 'AI geographic composite defect: places Golubac Fortress impossibly inside the steep Kazan narrows and invents a painted dedicated bike lane along the narrow cliff highway.',
    priority: 6,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Authentic EuroVelo 6 cycling along the real Đerdap Danube Gorge shoreline',
      projectedScore: 89,
      sourceTier: 'Tier 1 — Active Travel Editorial Commission',
      rationale: 'Replaces impossible AI fortress-in-Kazan geography with real documentary cycling photography along Eastern Serbia’s iconic EuroVelo 6 Danube route.',
      briefDetails: 'Shoot 1–2 cyclists riding the sunlit lakeside EuroVelo 6 road beside the Danube near Donji Milanovac or Golubac — authentic Serbian river cliffs, no composite landmarks (3:2, ≥2400px).',
    },
  },
  // #13 — Splavarenje Tarom — Tara River Rafting
  '85': {
    acc: 24, comp: 14, emo: 14, brand: 9, mob: 3,
    critique: 'SEVERE ORIENTATION DEFECT (768×1376, 9:16 vertical portrait): Cropping this tall vertical image into horizontal mobile cards slices right across the raft and paddlers’ bodies.',
    priority: 5,
    replacement: {
      type: 'COMMONS_CANDIDATE',
      label: 'Elevated 3:2 Landscape Tara River Emerald Canyon Rafting (CC BY-SA 4.0, Self-Host)',
      ...COMMONS.TARA_RAFTING,
      projectedScore: 86,
      sourceTier: 'Tier 2 — Verified Wikimedia Commons (Self-Host)',
      rationale: 'Replaces the broken 9:16 portrait crop with an authentic 2800×1867 (3:2) National Geographic-style elevated shot of two rafts navigating the crystal-clear turquoise Tara canyon.',
    },
  },
  // #14 — Through the Stone Gates (Vratna Natural Bridges)
  '104': {
    acc: 21, comp: 11, emo: 11, brand: 10, mob: 5,
    critique: 'ORIENTATION & EXPOSURE DEFECT: Vertical portrait (2736×3648, 3:4) shot sharply upward into blown-out white sky so the monumental Vratna stone arch is almost unrecognizable when cropped horizontally.',
    priority: 3,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Horizontal 3:2 architectural landscape framing the soaring Vratna Stone Arch (Mala or Velika Prerast)',
      projectedScore: 91,
      sourceTier: 'Tier 1 — Eastern Serbia Nature Photography Commission',
      rationale: 'Vratna’s natural limestone arches are among Europe’s tallest; a clean landscape shot from riverbed level looking cleanly THROUGH the stone arch transforms this into a showstopping hero.',
      briefDetails: 'Shoot horizontal 3:2 (≥2400px) from the Vratna stream bed in soft dappled forest light, framing the full soaring limestone arch opening cleanly with lush moss and balanced sky exposure.',
    },
  },
  // #15 — The Hidden Canyon Road (Jerma Gorge)
  '105': {
    acc: 25, comp: 21, emo: 16, brand: 12, mob: 8,
    critique: 'Crisp real 1920×1280 sunlit photograph of the warm limestone cliffs and cascading emerald-amber waters inside Jerma Gorge. Authentic wild Eastern Serbian texture.',
    priority: 22,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Jerma Gorge hero (82/100 Premium)',
      projectedScore: 82,
      sourceTier: 'Current Validated Asset (Real Photograph)',
      rationale: 'Authentic high-res 3:2 nature photography with strong depth and warm canyon rock light.',
    },
  },
  // #16 — The Turquoise Spring Journey (Krupaj Spring)
  '107': {
    acc: 27, comp: 16, emo: 15, brand: 10, mob: 8,
    critique: 'Real 1920×1440 photograph capturing Krupajsko Vrelo’s unmistakable surreal turquoise water, but rusty iron railing and rough timber weir planks clutter the lower-left foreground.',
    priority: 11,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Uncluttered framing of Krupajsko Vrelo turquoise karst pool & cave mouth (Retain Interim)',
      projectedScore: 90,
      sourceTier: 'Tier 1 — Homolje Nature Commission',
      rationale: 'Current photo proves the real vivid turquoise hue (safe interim), while a slightly shifted vantage framing the emerald moss, waterfall, and deep blue karst pool without rusty pipes will achieve NatGeo polish.',
      briefDetails: 'Shoot Krupajsko Vrelo in soft morning shade (to avoid water glare) framed clean of modern iron pipes/walkways, emphasizing the glowing turquoise basin and mossy limestone cave (3:2, ≥2400px).',
    },
  },
  // #17 — F1-01 Rtanj Pyramid Summit Ascent
  'F1-01': {
    acc: 25, comp: 21, emo: 16, brand: 11, mob: 8,
    critique: 'Real 1920×1280 serene blue-hour panorama looking across layered eastern Serbian mountain ridges from Rtanj. Calm, crisp 3:2 trail photography.',
    priority: 20,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Rtanj Summit Trail hero (81/100 Premium)',
      projectedScore: 81,
      sourceTier: 'Current Validated Asset (Real Photograph)',
      rationale: 'Authentic 3:2 photography with clean dawn atmosphere and strong mobile crop.',
    },
  },
  // #18 — F1-02 Midžor High-Peak Summit Ridge
  'F1-02': {
    acc: 27, comp: 21, emo: 16, brand: 11, mob: 8,
    critique: 'Real 1920×1440 sunlit sweeping alpine meadow ridge of Midžor (2,169m, Serbia’s highest peak) under clear sky. Authentic, expansive, cleanly composed.',
    priority: 24,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Midžor Summit Ridge hero (83/100 Premium)',
      projectedScore: 83,
      sourceTier: 'Current Validated Asset (Real Photograph)',
      rationale: 'Genuinely showcases Stara Planina’s open highland ridgeline in crisp high resolution.',
    },
  },
  // #19 — F1-03 Suva Planina Ridge Traverse & Trem Peak
  'F1-03': {
    acc: 27, comp: 20, emo: 16, brand: 10, mob: 5,
    critique: 'Dramatic golden-hour photograph of Suva Planina’s jagged limestone ridge toward Trem Peak, BUT native vertical portrait (1280×1920, 2:3) loses upper peak and lower cliff context when cropped into landscape cards.',
    priority: 9,
    replacement: {
      type: 'COMMONS_CANDIDATE',
      label: 'Full-width 3:2 Landscape Suva Planina & Trem Peak Karst Ridge (CC BY-SA 4.0, Self-Host)',
      ...COMMONS.SUVA_PLANINA,
      projectedScore: 83,
      sourceTier: 'Tier 2 — Verified Wikimedia Commons (Self-Host)',
      rationale: 'Provides native 3001×2001 (3:2) horizontal landscape orientation capturing Suva Planina’s sweeping golden karst highland cleanly without vertical portrait cropping.',
    },
  },
  // #20 — F1-04 Rajac Alpine Meadow Circuit
  'F1-04': {
    acc: 12, comp: 16, emo: 12, brand: 9, mob: 7,
    critique: 'SUBJECT MISMATCH: For "Rajac Alpine Meadow Circuit" (a serene hiking trail in the F1 nature series), this photo shows costumed men mowing grass in the crowded "Kosidba na Rajcu" folklore competition with hundreds of spectators behind them.',
    priority: 2,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Uncrowded sunlit Rajac / Suvobor alpine wildflower meadow hiking ridge',
      projectedScore: 89,
      sourceTier: 'Tier 1 — Western Serbia Hiking Trail Photography',
      rationale: 'Aligns the card visually with the other F1 mountain trail cards by depicting serene rolling Rajac beech forests and golden summer meadows rather than a crowded scythe competition.',
      briefDetails: 'Shoot an uncrowded footpath curving across Rajac’s rolling sunlit meadows and birch/beech copses at late afternoon golden hour (3:2 landscape, ≥2400px).',
    },
  },
  // #21 — F1-05 Veliki Štrbac Danube Gorge Trail
  'F1-05': {
    acc: 28, comp: 20, emo: 16, brand: 10, mob: 6,
    critique: 'Real breathtaking summit overlook from Veliki Štrbac gazing directly down onto the Danube Kazan horseshoe! Only slight constraint is wide 1920×893 (2.15:1) panoramic ratio, which still centers the river bend cleanly.',
    priority: 19,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Veliki Štrbac Trail hero (80/100 Premium)',
      projectedScore: 80,
      sourceTier: 'Current Validated Asset (Real Photograph)',
      rationale: 'Unmistakable authentic viewpoint of Serbia’s premier Danube hiking summit.',
    },
  },
  // #22 — F1-06 Stolovi Wild Horse Ridge Trail
  'F1-06': {
    acc: 30, comp: 24, emo: 19, brand: 11, mob: 7,
    critique: 'EXCEPTIONAL BENCHMARK (91/100): Real 1920×1280 National Geographic-grade golden sunset photograph of semi-wild horses silhouetted along Mount Stolovi’s grassy ridge with layered twilight Balkan peaks behind. Pure magic.',
    priority: 36,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain EXCEPTIONAL Stolovi Wild Horse Ridge masterpiece (91/100)',
      projectedScore: 91,
      sourceTier: 'Current Validated Benchmark (Real Photograph)',
      rationale: 'Gold-standard authentic Serbian nature photography — preserve permanently as an IDEMO benchmark.',
    },
  },
  // #23 — F1-07 Divčibare Twin Peaks Trail
  'F1-07': {
    acc: 26, comp: 19, emo: 14, brand: 11, mob: 8,
    critique: 'Authentic 1920×1285 panoramic lookout from Maljen / Divčibare across rolling western Serbian hills; genuine and peaceful, slightly muted by hazy overcast daylight.',
    priority: 15,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Clear golden-hour sunrise ridge shot from Crni Vrh / Kraljev Sto (Retain Interim)',
      projectedScore: 88,
      sourceTier: 'Tier 1 — Regional Trail Upgrade (Low Priority)',
      rationale: 'Genuine photograph safe to retain interim; clearer warm-light visibility across the twin peaks would elevate contrast and allure.',
      briefDetails: 'Capture Divčibare’s Crni Vrh or Kraljev Sto meadow trail in crisp golden morning light with clear distant Valjevo mountain layers (3:2, ≥2400px).',
    },
  },
  // #24 — F1-08 Beljanica Plateau & Waterfall Crest Trail
  'F1-08': {
    acc: 27, comp: 21, emo: 16, brand: 11, mob: 8,
    critique: 'Crisp real 1920×1080 photograph of emerald mossy limestone cascades at Lisine below Beljanica — fresh, tactile, deeply authentic Eastern Serbian karst water.',
    priority: 23,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Beljanica / Lisine Waterfall hero (83/100 Premium)',
      projectedScore: 83,
      sourceTier: 'Current Validated Asset (Real Photograph)',
      rationale: 'Vibrant natural greens, genuine sense of place, and clean widescreen framing.',
    },
  },
  // #25 — F1-09 Kopaonik Celestial Ridge & Metođe Walk
  'F1-09': {
    acc: 28, comp: 22, emo: 17, brand: 11, mob: 6,
    critique: 'Stunning real summer Kopaonik photograph with dramatic cloud shadows and golden sunbeams illuminating rolling emerald spruce ridges. Wide 1920×889 (2.16:1) ratio crops cleanly onto the glowing summit.',
    priority: 29,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Kopaonik Summer Ridge hero (84/100 Premium)',
      projectedScore: 84,
      sourceTier: 'Current Validated Asset (Real Photograph)',
      rationale: 'Spectacular natural light contrasting beautifully with winter Kopaonik card 57.',
    },
  },
  // #26 — F1-10 Povlen Three Peaks Mountain Traverse
  'F1-10': {
    acc: 26, comp: 20, emo: 16, brand: 10, mob: 6,
    critique: 'Warm, inviting real autumn hiking photograph on Povlen’s sunlit ridge bordered by crimson beech woods; only limitation is modest 1000×667 resolution below 1400px hero target.',
    priority: 14,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'High-res ≥2400px version / autumn ridge re-shoot of Povlen Three Peaks (Retain Interim)',
      projectedScore: 88,
      sourceTier: 'Tier 1 — High-Resolution Source Upgrade',
      rationale: 'Composition and mood are already strong; simply sourcing a full ≥2400px master frame prevents upscaling softness on high-DPI displays.',
      briefDetails: 'Obtain original high-res camera master or shoot matching golden autumn footpath along Mali/Srednji/Veliki Povlen ridge (3:2, ≥2400px).',
    },
  },
  // #27 — Humska Cigar Lounge
  '41': {
    acc: 21, comp: 21, emo: 16, brand: 12, mob: 8,
    critique: 'Moody wood-paneled tufted-leather whisky & cigar lounge fitting Belgrade’s private club aesthetic, with minor synthetic wall sign reading "BELGRADE DRAM" rather than Humska.',
    priority: 13,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Official Humska Cigar Lounge Belgrade interior photograph (Retain Interim)',
      projectedScore: 89,
      sourceTier: 'Tier 1 — Official Venue Press Kit',
      rationale: 'Current visual mood is strong and tasteful, while an authentic photograph of Humska’s real salon removes the fictional "BELGRADE DRAM" wall plaque.',
      briefDetails: 'Request licensed low-light interior photo of leather armchairs, humidor, and amber whisky bar directly from Humska Cigar Lounge (3:2, ≥2400px).',
    },
  },
  // #28 — Belgrade Dance Festival
  '96': {
    acc: 25, comp: 22, emo: 17, brand: 12, mob: 8,
    critique: 'Sculptural contemporary ballet trio lit dramatically on a dark stage with legible "BEOGRADSKO DRAMSKO POZORIŠTE" inscription — refined, cultured international arts luxury.',
    priority: 27,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Belgrade Dance Festival hero (84/100 Premium)',
      projectedScore: 84,
      sourceTier: 'Current Validated Asset',
      rationale: 'High artistic sophistication matching Monocle / Financial Times Weekend cultural standards.',
    },
  },
  // #29 — Mikser Festival
  '97': {
    acc: 24, comp: 22, emo: 16, brand: 13, mob: 8,
    critique: 'Sunlit industrial brick-warehouse design exhibition hall in Savamala/Dorćol with clean architectural models and "URBAN INNOVATION HUB BELGRADE" display — very Monocle editorial.',
    priority: 26,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Mikser Festival hero (83/100 Premium)',
      projectedScore: 83,
      sourceTier: 'Current Validated Asset',
      rationale: 'Conveys Belgrade’s contemporary design & architecture energy effortlessly.',
    },
  },
  // #30 — Arsenal Fest
  '98': {
    acc: 25, comp: 21, emo: 17, brand: 12, mob: 8,
    critique: 'Electric night concert framed directly inside Kragujevac’s iconic 19th-century red-brick Knežev Arsenal industrial walls — captures Arsenal Fest’s unmistakable architectural identity.',
    priority: 25,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Arsenal Fest hero (83/100 Premium)',
      projectedScore: 83,
      sourceTier: 'Current Validated Asset',
      rationale: 'Unmistakable historic foundry venue atmosphere with vivid nocturnal energy.',
    },
  },
  // #31 — EXIT Festival
  '99': {
    acc: 26, comp: 22, emo: 18, brand: 12, mob: 8,
    critique: 'Iconic Petrovaradin Fortress clock tower illuminated directly behind the glowing EXIT Festival stage & sea of festivalgoers — accurate landmark identity and crisp "EXIT FESTIVAL" banner.',
    priority: 33,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current EXIT Festival hero (86/100 Premium)',
      projectedScore: 86,
      sourceTier: 'Current Validated Asset',
      rationale: 'Instantly recognizable Novi Sad fortress festival scale and atmosphere.',
    },
  },
  // #32 — Lovefest
  '100': {
    acc: 23, comp: 20, emo: 17, brand: 12, mob: 8,
    critique: 'Glowing music stage reflected across Vrnjačka Banja’s lush tree-lined park lake at night — visually distinctive summer electronic-music atmosphere.',
    priority: 17,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Lovefest hero (80/100 Premium)',
      projectedScore: 80,
      sourceTier: 'Current Validated Asset',
      rationale: 'Clean reflection composition that captures Lovefest’s distinct park-and-lake character.',
    },
  },
  // #33 — Mokra Gora (Šargan Eight)
  '22': {
    acc: 26, comp: 22, emo: 18, brand: 12, mob: 8,
    critique: 'Storybook heritage steam locomotive trailing crisp white vapor across a curved timber trestle over forested Mokra Gora gorges — iconic railway-romance photography.',
    priority: 34,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Mokra Gora / Šargan Eight hero (86/100 Premium)',
      projectedScore: 86,
      sourceTier: 'Current Validated Asset',
      rationale: 'High emotional wonder and unmistakable heritage railway storytelling.',
    },
  },
  // #34 — Drvengrad (Küstendorf)
  '30': {
    acc: 25, comp: 22, emo: 17, brand: 12, mob: 8,
    critique: 'Charming wooden-shingled hillside streets, timber Orthodox church, and misty Tara mountain backdrop faithfully conveying Mećavnik / Drvengrad’s ethno-cinema village atmosphere.',
    priority: 29,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Drvengrad hero (84/100 Premium)',
      projectedScore: 84,
      sourceTier: 'Current Validated Asset',
      rationale: 'Warm storybook architecture and clean daylight framing.',
    },
  },
  // #35 — CRITICAL AUTO-FAIL: Salaš Katai (Mali Iđoš)
  '159': {
    acc: 0, comp: 4, emo: 3, brand: 4, mob: 3,
    critique: 'SHOCKING CRITICAL AUTO-FAIL (0/30 Accuracy — 14/100): For "Salaš Katai (Mali Iđoš)" (a beloved traditional Vojvodina family salaš & heritage bakery/equestrian farmstead), this image is a low-res 719×960 vertical street snapshot of a random red clothing-store banner reading "STATE OF ART"!!',
    priority: 1,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Authentic Salaš Katai (Mali Iđoš) whitewashed Vojvodina courtyard, horse paddock & bakery',
      projectedScore: 90,
      sourceTier: 'Tier 1 — Official Salaš Katai Press Archive / Editorial Shoot',
      rationale: 'Immediately eliminates a completely unrelated "STATE OF ART" retail store banner and restores authentic Vojvodina family hospitality.',
      briefDetails: 'Request licensed high-res horizontal 3:2 photograph (≥2400px) from Salaš Katai (Mali Iđoš): traditional Pannonian whitewashed veranda, brick bread oven, or sunlit equine pasture.',
    },
  },
  // #36 — Babina Reka Ethno Estate (Lazarevac)
  '161': {
    acc: 25, comp: 14, emo: 10, brand: 10, mob: 8,
    critique: 'Geographically real 4272×2848 photograph of Babina Reka’s pond & wooden footbridge, BUT shot in bleak, muddy, leafless late winter under flat grey overcast sky — stripping away all hospitality appeal.',
    priority: 4,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Lush spring/summer sunlit photograph of Babina Reka Ethno Estate lake, bridge & stone cottages',
      projectedScore: 90,
      sourceTier: 'Tier 1 — Official Babina Reka Estate Press Kit / Warm-Season Shoot',
      rationale: 'Babina Reka is renowned for its lush emerald forest basin, lily pond, wooden footbridge, and warm Šumadija stone-and-timber architecture — a warm-season golden-hour photo will transform desirability.',
      briefDetails: 'Obtain or shoot lush green-season golden-hour 3:2 photo (≥2400px) looking across Babina Reka’s mirror lake and wooden bridge toward the stone-and-timber restaurant cottages.',
    },
  },
};

function cleanMojibake(s: string): string {
  return String(s || '')
    .replace(/Ä\u0090/g, 'Đ')
    .replace(/Ä\u008d/g, 'č')
    .replace(/Ä\u0087/g, 'ć')
    .replace(/Ĺˇ/g, 'š')
    .replace(/Ĺž/g, 'ž')
    .replace(/Ã¼/g, 'ü')
    .replace(/KĂĽstendorf/g, 'Küstendorf')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, '');
}

function escapeHtml(s: string): string {
  return cleanMojibake(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function csvCell(v: unknown): string {
  const s = cleanMojibake(String(v ?? ''));
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function main() {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(OUT_DIR, 'batch4_dedup_manifest.json'), 'utf8')
  );

  const evaluations: EvaluatedAssignment[] = [];

  for (const g of manifest.groups) {
    const dims = g.width && g.height ? `${g.width}×${g.height}` : 'Unknown';
    const ratio = g.width && g.height ? (g.width / g.height).toFixed(2) : '?';

    for (const item of g.items) {
      const ev = EVAL_MAP[item.id];
      if (!ev) {
        throw new Error(`Missing visual evaluation for Batch 4 item ID: ${item.id} (${item.title})`);
      }
      const total = ev.acc + ev.comp + ev.emo + ev.brand + ev.mob;
      const tier = tierFor(total, ev.acc);
      evaluations.push({
        id: item.id,
        title: cleanMojibake(item.title),
        surface: item.surface,
        category: item.category,
        bucket: g.bucket,
        tileIndex: g.tileIndex,
        filename: g.filename,
        resolvedUrl: g.resolvedUrl,
        dimensions: dims,
        aspectRatio: ratio,
        scoreAccuracy: ev.acc,
        scoreComposition: ev.comp,
        scoreEmotion: ev.emo,
        scoreBrand: ev.brand,
        scoreMobile: ev.mob,
        totalScore: total,
        tier,
        visualCritique: ev.critique,
        editorialDecision: decisionFor(tier),
        priorityRank: ev.priority,
        replacement: ev.replacement,
      });
    }
  }

  evaluations.sort((a, b) => a.priorityRank - b.priorityRank || a.totalScore - b.totalScore);

  const tierCounts = { EXCEPTIONAL: 0, PREMIUM: 0, IMPROVE: 0, REPLACE: 0 };
  let commonsReady = 0;
  let editorialBriefs = 0;
  let retainCount = 0;
  let scoreSum = 0;

  for (const e of evaluations) {
    tierCounts[e.tier]++;
    scoreSum += e.totalScore;
    if (e.replacement.type === 'COMMONS_CANDIDATE') commonsReady++;
    else if (e.replacement.type === 'ACQUISITION_BRIEF') editorialBriefs++;
    else retainCount++;
  }

  const avgScore = Number((scoreSum / evaluations.length).toFixed(1));

  // 1. JSON output
  const jsonOutput = {
    phase: 'Phase 1B — Batch 4 (Final Batch)',
    generatedAt: new Date().toISOString(),
    totals: {
      uniqueAssets: manifest.uniqueAssets,
      totalAssignments: evaluations.length,
      averageScore: avgScore,
      tierCounts,
      replacementBreakdown: {
        verifiedCommonsReadyToSelfHost: commonsReady,
        editorialAcquisitionBriefs: editorialBriefs,
        retainCurrent: retainCount,
      },
      cumulativePhase1BCoverage: '160 / 160 unique Serbia URLs (100% complete)',
    },
    evaluations,
  };
  fs.writeFileSync(
    path.join(OUT_DIR, 'batch4_editorial_results.json'),
    JSON.stringify(jsonOutput, null, 2),
    'utf8'
  );

  // 2. CSV output
  const csvHeaders = [
    'Priority', 'ID', 'Title', 'Surface', 'Category', 'Bucket', 'Tile', 'Filename',
    'Dimensions', 'Aspect_Ratio', 'Score_Accuracy_30', 'Score_Composition_25',
    'Score_Emotion_20', 'Score_Brand_15', 'Score_Mobile_10', 'Total_Score_100',
    'Editorial_Tier', 'Recommended_Action', 'Replacement_Type', 'Proposed_Solution',
    'Projected_Score', 'Source_License', 'Source_Author', 'Source_URL',
    'Visual_Critique', 'Brief_Spec',
  ];
  const csvRows = [csvHeaders.map(csvCell).join(',')];
  for (const e of evaluations) {
    csvRows.push(
      [
        e.priorityRank, e.id, e.title, e.surface, e.category, e.bucket,
        `#${String(e.tileIndex).padStart(2, '0')}`, e.filename, e.dimensions, e.aspectRatio,
        e.scoreAccuracy, e.scoreComposition, e.scoreEmotion, e.scoreBrand, e.scoreMobile,
        e.totalScore, e.tier, e.editorialDecision, e.replacement.type, e.replacement.label,
        e.replacement.projectedScore ?? e.totalScore, e.replacement.license ?? '',
        e.replacement.author ?? '', e.replacement.sourcePageUrl ?? '',
        e.visualCritique, e.replacement.briefDetails ?? '',
      ].map(csvCell).join(',')
    );
  }
  fs.writeFileSync(path.join(OUT_DIR, 'batch4_scoring_register.csv'), csvRows.join('\n'), 'utf8');

  // 3. Standalone Interactive HTML Visual Editorial Review Board
  const tierColors: Record<EditorialTier, string> = {
    EXCEPTIONAL: 'background:#E6F4EC;color:#14532D;border-color:#9DD4B4;',
    PREMIUM: 'background:#ECF5F0;color:#1E4D36;border-color:#B7D9C6;',
    IMPROVE: 'background:#FDF6E4;color:#854D0E;border-color:#E8D19A;',
    REPLACE: 'background:#FDECEC;color:#800020;border-color:#E8B4BE;',
  };
  const bucketLabels: Record<string, string> = {
    WELLNESS_MEDICAL: 'Wellness & Medical',
    NATURE_ADVENTURE: 'Nature & Trails',
    NIGHTLIFE_FESTIVALS: 'Festivals & Nightlife',
    REGIONAL_EXPERIENCES: 'Regional Estates & Railways',
  };

  const cardsHtml = evaluations
    .map((e) => {
      const leftMedia = `<img src="${escapeHtml(e.resolvedUrl)}" alt="${escapeHtml(e.title)}" loading="lazy" />`;
      const rightPanel =
        e.replacement.type === 'COMMONS_CANDIDATE'
          ? `
            <div class="photo-box">
              <img src="${escapeHtml(e.replacement.thumbUrl || '')}" alt="${escapeHtml(e.replacement.label)}" loading="lazy" />
              <span class="img-tag tag-good">PROPOSED • ${escapeHtml(e.replacement.dimensions || '')} • Est. ${e.replacement.projectedScore}/100</span>
            </div>
            <div class="meta-box">
              <div class="meta-title">${escapeHtml(e.replacement.label)}</div>
              <div class="meta-sub">${escapeHtml(e.replacement.sourceTier)} · Self-host into IDEMO Storage in Phase 1C</div>
              <p class="meta-text">${escapeHtml(e.replacement.rationale)}</p>
              <div class="license-bar">
                <span><strong>Author:</strong> ${escapeHtml(e.replacement.author || 'Unknown')}</span>
                <span><strong>License:</strong> ${escapeHtml(e.replacement.license || '')}</span>
                <a href="${escapeHtml(e.replacement.sourcePageUrl || '#')}" target="_blank" rel="noopener">Wikimedia Source ↗</a>
              </div>
            </div>`
          : `
            <div class="brief-panel ${e.replacement.type === 'RETAIN_CURRENT' ? 'brief-retain' : 'brief-acquire'}">
              <div class="brief-kicker">${
                e.replacement.type === 'RETAIN_CURRENT'
                  ? '✓ EDITORIAL QUALITY VERIFIED — RETAIN'
                  : '◎ PROFESSIONAL PHOTOGRAPHY ACQUISITION BRIEF'
              }</div>
              <div class="brief-title">${escapeHtml(e.replacement.label)}</div>
              <div class="meta-sub">${escapeHtml(e.replacement.sourceTier)} · Target Score: ${e.replacement.projectedScore}/100</div>
              <p class="meta-text"><strong>Editorial Rationale:</strong> ${escapeHtml(e.replacement.rationale)}</p>
              ${e.replacement.briefDetails ? `<p class="brief-spec"><strong>Production / Acquisition Spec:</strong> ${escapeHtml(e.replacement.briefDetails)}</p>` : ''}
            </div>`;

      return `
      <article class="review-card" data-id="${escapeHtml(e.id)}" data-bucket="${escapeHtml(e.bucket)}" data-tier="${escapeHtml(e.tier)}" data-rtype="${escapeHtml(e.replacement.type)}" data-search="${escapeHtml((e.id + ' ' + e.title + ' ' + e.filename + ' ' + e.surface + ' ' + e.category).toLowerCase())}">
        <div class="card-head">
          <div>
            <span class="rec-id">${escapeHtml(e.id)}</span>
            <span class="cat-label">${escapeHtml(bucketLabels[e.bucket] || e.bucket)} · ${escapeHtml(e.surface)}</span>
            <h3 class="rec-title">${escapeHtml(e.title)}</h3>
          </div>
          <div class="score-summary">
            <span class="tier-badge" style="${tierColors[e.tier]}">${escapeHtml(e.tier)}</span>
            <span class="score-num">${e.totalScore}<small>/100</small></span>
          </div>
        </div>

        <div class="compare-grid">
          <div class="pane">
            <div class="photo-box">
              ${leftMedia}
              <span class="img-tag tag-curr">CURRENT • ${escapeHtml(e.dimensions)} (${e.aspectRatio}:1)</span>
            </div>
            <div class="meta-box">
              <div class="pillars">
                <span>Acc <strong>${e.scoreAccuracy}</strong>/30</span>
                <span>Comp <strong>${e.scoreComposition}</strong>/25</span>
                <span>Emo <strong>${e.scoreEmotion}</strong>/20</span>
                <span>Brand <strong>${e.scoreBrand}</strong>/15</span>
                <span>Mob <strong>${e.scoreMobile}</strong>/10</span>
              </div>
              <div class="filename-line"><code>${escapeHtml(e.filename)}</code> · Batch 4 Tile #${String(e.tileIndex).padStart(2, '0')}</div>
              <p class="meta-text">${escapeHtml(e.visualCritique)}</p>
            </div>
          </div>

          <div class="pane">
            ${rightPanel}
          </div>
        </div>

        <div class="decision-row">
          <span class="rec-suggestion">Recommended: <strong>${escapeHtml(e.editorialDecision)}</strong></span>
          <div class="decision-btns">
            <button type="button" class="dec-btn" data-decision="APPROVE_PROPOSED" onclick="setDecision('${escapeHtml(e.id)}', 'APPROVE_PROPOSED')">Approve Proposal</button>
            <button type="button" class="dec-btn" data-decision="COMMISSION_SHOOT" onclick="setDecision('${escapeHtml(e.id)}', 'COMMISSION_SHOOT')">Request Custom Photo</button>
            <button type="button" class="dec-btn" data-decision="KEEP_CURRENT" onclick="setDecision('${escapeHtml(e.id)}', 'KEEP_CURRENT')">Keep Current</button>
            <button type="button" class="dec-btn" data-decision="HOLD" onclick="setDecision('${escapeHtml(e.id)}', 'HOLD')">Hold</button>
          </div>
        </div>
      </article>`;
    })
    .join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>IDEMO Serbia — Phase 1B (Batch 4 — Final Batch) Visual Editorial Review</title>
<style>
  :root { --ivory:#FAF9F5; --sand:#F1EDE4; --border:#DED9CD; --ink:#1D1F19; --muted:#5F5D54; --oxblood:#800020; --forest:#1E3A2A; --white:#FFFFFF; }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--ivory); color:var(--ink); font-family:-apple-system,BlinkMacSystemFont,"Inter","Segoe UI",sans-serif; line-height:1.48; }
  header { background:var(--white); border-bottom:1px solid var(--border); padding:26px 24px 20px; }
  .wrap { max-width:1260px; margin:0 auto; }
  .kicker { font-size:11px; letter-spacing:0.22em; text-transform:uppercase; font-weight:800; color:var(--oxblood); }
  h1 { margin:6px 0 6px; font-family:Georgia,"Playfair Display",serif; font-size:clamp(24px,3vw,34px); letter-spacing:-0.02em; }
  .lead { margin:0; color:var(--muted); max-width:860px; font-size:14.5px; }
  .kpi-strip { display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:10px; margin-top:16px; }
  .kpi { background:var(--ivory); border:1px solid var(--border); border-radius:10px; padding:12px 14px; }
  .kpi .v { font-family:Georgia,serif; font-size:24px; font-weight:700; }
  .kpi .l { font-size:11px; text-transform:uppercase; letter-spacing:0.1em; color:var(--muted); font-weight:700; }
  .kpi.danger .v { color:var(--oxblood); }
  .kpi.good .v { color:var(--forest); }
  .toolbar { position:sticky; top:0; z-index:40; background:rgba(250,249,245,0.96); backdrop-filter:blur(8px); border-bottom:1px solid var(--border); padding:12px 24px; }
  .toolbar-inner { max-width:1260px; margin:0 auto; display:flex; flex-wrap:wrap; gap:10px; align-items:center; justify-content:space-between; }
  .filters { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
  select, input[type="search"] { padding:8px 12px; border-radius:8px; border:1px solid var(--border); background:var(--white); color:var(--ink); font-size:13px; }
  .actions { display:flex; gap:8px; flex-wrap:wrap; align-items:center; }
  .btn-primary, .btn-outline { padding:8px 14px; border-radius:8px; font-size:12.5px; font-weight:700; cursor:pointer; text-decoration:none; display:inline-flex; align-items:center; gap:6px; }
  .btn-primary { background:var(--oxblood); color:#fff; border:1px solid var(--oxblood); }
  .btn-outline { background:var(--white); color:var(--ink); border:1px solid var(--border); }
  main { padding:22px 24px 64px; }
  .review-card { background:var(--white); border:1px solid var(--border); border-radius:16px; padding:18px; margin-bottom:18px; box-shadow:0 2px 10px rgba(29,31,25,0.04); }
  .card-head { display:flex; justify-content:space-between; align-items:flex-start; gap:16px; margin-bottom:14px; padding-bottom:12px; border-bottom:1px solid var(--sand); }
  .rec-id { display:inline-block; font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:12px; font-weight:700; background:var(--sand); padding:2px 8px; border-radius:6px; margin-right:8px; }
  .cat-label { font-size:11.5px; text-transform:uppercase; letter-spacing:0.1em; color:var(--muted); font-weight:700; }
  .rec-title { margin:4px 0 0; font-family:Georgia,serif; font-size:20px; line-height:1.2; }
  .score-summary { display:flex; align-items:center; gap:10px; }
  .tier-badge { font-size:11px; font-weight:800; letter-spacing:0.1em; padding:4px 10px; border-radius:6px; border:1px solid transparent; white-space:nowrap; }
  .score-num { font-family:Georgia,serif; font-size:24px; font-weight:700; white-space:nowrap; }
  .score-num small { font-size:12px; color:var(--muted); font-weight:500; }
  .compare-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px; }
  @media (max-width:820px) { .compare-grid { grid-template-columns:1fr; } }
  .pane { display:flex; flex-direction:column; gap:10px; }
  .photo-box { position:relative; aspect-ratio:16/10; border-radius:12px; overflow:hidden; background:var(--sand); border:1px solid var(--border); }
  .photo-box img { width:100%; height:100%; object-fit:cover; display:block; }
  .img-tag { position:absolute; left:10px; bottom:10px; padding:4px 9px; border-radius:6px; font-size:11px; font-weight:700; backdrop-filter:blur(6px); }
  .tag-curr { background:rgba(29,31,25,0.82); color:#FAF9F5; }
  .tag-good { background:rgba(30,58,42,0.9); color:#FAF9F5; }
  .meta-box { font-size:13px; }
  .pillars { display:flex; flex-wrap:wrap; gap:6px; margin-bottom:6px; }
  .pillars span { background:var(--ivory); border:1px solid var(--border); border-radius:6px; padding:2px 7px; font-size:11.5px; color:var(--muted); }
  .pillars strong { color:var(--ink); }
  .filename-line { font-size:11.5px; color:var(--muted); margin-bottom:6px; word-break:break-all; }
  .meta-title { font-weight:700; font-size:14px; margin-bottom:2px; }
  .meta-sub { font-size:11.5px; color:var(--muted); margin-bottom:6px; font-weight:600; }
  .meta-text { margin:0; color:#2D3025; font-size:13px; }
  .license-bar { margin-top:8px; padding-top:8px; border-top:1px dashed var(--border); display:flex; flex-wrap:wrap; gap:10px; font-size:11.5px; color:var(--muted); }
  .license-bar a { color:var(--oxblood); font-weight:700; text-decoration:none; }
  .brief-panel { height:100%; border-radius:12px; padding:16px; border:1px solid var(--border); display:flex; flex-direction:column; justify-content:center; gap:6px; }
  .brief-acquire { background:#FBF9F2; border-color:#E3D6B5; }
  .brief-retain { background:#F2F7F4; border-color:#BDD8C8; }
  .brief-kicker { font-size:11px; font-weight:800; letter-spacing:0.12em; color:var(--oxblood); }
  .brief-retain .brief-kicker { color:var(--forest); }
  .brief-title { font-family:Georgia,serif; font-size:17px; font-weight:700; }
  .brief-spec { margin:4px 0 0; font-size:12.5px; color:var(--ink); background:rgba(255,255,255,0.75); padding:10px; border-radius:8px; border:1px solid var(--border); }
  .decision-row { margin-top:14px; padding-top:12px; border-top:1px solid var(--sand); display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; }
  .rec-suggestion { font-size:12px; color:var(--muted); }
  .decision-btns { display:flex; flex-wrap:wrap; gap:6px; }
  .dec-btn { padding:6px 11px; font-size:12px; font-weight:700; border-radius:7px; border:1px solid var(--border); background:var(--ivory); color:var(--ink); cursor:pointer; }
  .dec-btn.active { background:var(--oxblood); color:#fff; border-color:var(--oxblood); }
  .count-pill { font-size:12px; color:var(--muted); font-weight:600; }
</style>
</head>
<body>
<header>
  <div class="wrap">
    <div class="kicker">IDEMO SERBIA • PHASE 1B — BATCH 4 (FINAL BATCH — 100% CATALOGUE COVERAGE)</div>
    <h1>Nature Trails, Wellness Retreats, Festivals &amp; Regional Estates</h1>
    <p class="lead">
      Final 36 Serbia assignments (36 deduplicated unique assets), completing 100% visual evaluation of all 160 unique Serbia media assets across Batches 1–4. Verified Wikimedia Commons replacement previews are cached locally for instant inspection and will be self-hosted into IDEMO Supabase Storage in Phase 1C.
    </p>
    <div class="kpi-strip">
      <div class="kpi"><div class="v">${evaluations.length}</div><div class="l">Batch 4 Final Assets (160/160 Total)</div></div>
      <div class="kpi danger"><div class="v">${tierCounts.REPLACE}</div><div class="l">Replace (&lt;70 / 0/30 Fail)</div></div>
      <div class="kpi"><div class="v">${tierCounts.IMPROVE}</div><div class="l">Improve (70–79)</div></div>
      <div class="kpi good"><div class="v">${tierCounts.EXCEPTIONAL + tierCounts.PREMIUM}</div><div class="l">Exceptional (${tierCounts.EXCEPTIONAL}) / Premium (${tierCounts.PREMIUM})</div></div>
      <div class="kpi good"><div class="v">${commonsReady}</div><div class="l">Verified Commons Ready</div></div>
      <div class="kpi"><div class="v">${editorialBriefs}</div><div class="l">Acquisition Briefs</div></div>
    </div>
  </div>
</header>

<div class="toolbar">
  <div class="toolbar-inner">
    <div class="filters">
      <select id="fBucket" onchange="applyFilters()">
        <option value="ALL">All Batch 4 Buckets (${evaluations.length})</option>
        <option value="NATURE_ADVENTURE">Nature &amp; Mountain Trails (20)</option>
        <option value="WELLNESS_MEDICAL">Wellness &amp; Medical (6)</option>
        <option value="NIGHTLIFE_FESTIVALS">Festivals &amp; Nightlife (6)</option>
        <option value="REGIONAL_EXPERIENCES">Regional Estates &amp; Railways (4)</option>
      </select>
      <select id="fTier" onchange="applyFilters()">
        <option value="ALL">All Editorial Tiers</option>
        <option value="REPLACE">REPLACE (&lt;70 / Auto-Fail)</option>
        <option value="IMPROVE">IMPROVE (70–79)</option>
        <option value="PREMIUM">PREMIUM (80–89)</option>
        <option value="EXCEPTIONAL">EXCEPTIONAL (90–100)</option>
      </select>
      <select id="fRType" onchange="applyFilters()">
        <option value="ALL">All Action Types</option>
        <option value="COMMONS_CANDIDATE">Verified Commons (Self-Host)</option>
        <option value="ACQUISITION_BRIEF">Editorial Acquisition Brief</option>
        <option value="RETAIN_CURRENT">Retain Current</option>
      </select>
      <input type="search" id="fSearch" placeholder="Filter by ID, title, filename..." oninput="applyFilters()" />
      <span class="count-pill" id="visCount">Showing ${evaluations.length} of ${evaluations.length}</span>
    </div>
    <div class="actions">
      <a class="btn-outline" href="./batch3_visual_editorial_review.html">← Batch 3 Board</a>
      <a class="btn-outline" href="./batch4_scoring_register.csv" download="serbia_phase1b_batch4_scoring_register.csv">Download Batch 4 CSV</a>
      <button type="button" class="btn-primary" onclick="exportDecisions()">Export Decisions (<span id="decCount">0</span>)</button>
    </div>
  </div>
</div>

<main class="wrap">
  <section id="cardsContainer">
    ${cardsHtml}
  </section>
</main>

<script>
  const decisions = JSON.parse(localStorage.getItem('idemo_phase1b_batch4_decisions') || '{}');
  function syncButtons() {
    document.querySelectorAll('.review-card').forEach(card => {
      const id = card.dataset.id;
      const val = decisions[id];
      card.querySelectorAll('.dec-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.decision === val);
      });
    });
    document.getElementById('decCount').textContent = Object.keys(decisions).length;
  }
  function setDecision(id, val) {
    if (decisions[id] === val) delete decisions[id];
    else decisions[id] = val;
    localStorage.setItem('idemo_phase1b_batch4_decisions', JSON.stringify(decisions));
    syncButtons();
  }
  function applyFilters() {
    const b = document.getElementById('fBucket').value;
    const t = document.getElementById('fTier').value;
    const r = document.getElementById('fRType').value;
    const q = document.getElementById('fSearch').value.trim().toLowerCase();
    let shown = 0;
    const cards = document.querySelectorAll('.review-card');
    cards.forEach(c => {
      const ok = (b === 'ALL' || c.dataset.bucket === b) && (t === 'ALL' || c.dataset.tier === t) && (r === 'ALL' || c.dataset.rtype === r) && (!q || c.dataset.search.includes(q));
      c.style.display = ok ? '' : 'none';
      if (ok) shown++;
    });
    document.getElementById('visCount').textContent = 'Showing ' + shown + ' of ' + cards.length;
  }
  function exportDecisions() {
    const payload = { phase: 'IDEMO Serbia Phase 1B — Batch 4 (Final)', exportedAt: new Date().toISOString(), decisions };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'idemo_serbia_phase1b_batch4_creator_decisions.json';
    a.click();
  }
  syncButtons();
</script>
</body>
</html>`;

  fs.writeFileSync(path.join(OUT_DIR, 'batch4_visual_editorial_review.html'), html, 'utf8');

  console.log('Batch 4 (FINAL) deliverables generated cleanly:');
  console.log(' - batch4_editorial_results.json:', evaluations.length, 'assignments /', manifest.uniqueAssets, 'unique assets');
  console.log(' - batch4_scoring_register.csv:', csvRows.length - 1, 'rows');
  console.log(' - batch4_visual_editorial_review.html:', (Buffer.byteLength(html) / 1024).toFixed(1), 'KB');
  console.log('Summary:', JSON.stringify(jsonOutput.totals, null, 2));
}

main();
