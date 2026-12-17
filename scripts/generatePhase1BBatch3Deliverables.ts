/**
 * IDEMO SERBIA — PHASE 1B (BATCH 3) EDITORIAL SCORING & VISUAL REVIEW GENERATOR
 *
 * Compiles all visually verified Batch 3 evaluations (48 assignments / 36 unique assets),
 * 4 visually verified Wikimedia Commons candidates (covering 5 assignments, cached locally
 * under docs/audits/phase1b/sheets/ for reliable browser preview — to be self-hosted in
 * IDEMO Supabase Storage in Phase 1C), and tailored Editorial Photography Acquisition Briefs into:
 *   1. docs/audits/phase1b/batch3_editorial_results.json
 *   2. docs/audits/phase1b/batch3_scoring_register.csv
 *   3. docs/audits/phase1b/batch3_visual_editorial_review.html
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

// Copy locally downloaded audit thumbnails so the Creator's browser preview never hits Wikimedia 429
const PREVIEW_COPIES: Array<{ src: string; dst: string }> = [
  { src: '/tmp/p1b_b3_cand/C12.jpg', dst: path.join(SHEET_DIR, 'preview_b3_bac_fortress.jpg') },
  { src: '/tmp/p1b_b3_cand2/C31.jpg', dst: path.join(SHEET_DIR, 'preview_b3_smederevo_danube.jpg') },
  { src: '/tmp/p1b_b3_cand2/C37.jpg', dst: path.join(SHEET_DIR, 'preview_b3_bajrakli_mosque.jpg') },
  { src: '/tmp/p1b_b3_cand2/C43.jpg', dst: path.join(SHEET_DIR, 'preview_b3_vrnjacka_belimarkovic.jpg') },
];

for (const cp of PREVIEW_COPIES) {
  if (fs.existsSync(cp.src)) fs.copyFileSync(cp.src, cp.dst);
}

const COMMONS = {
  BAC_FORTRESS: {
    fileTitle: 'File:Bac Fortress (25).jpg',
    thumbUrl: './sheets/preview_b3_bac_fortress.jpg',
    fullUrl: 'https://upload.wikimedia.org/wikipedia/commons/2/22/Bac_Fortress_%2825%29.jpg',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Bac_Fortress_(25).jpg',
    author: 'Tournasol7',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    dimensions: '5563×4031 (1.38:1)',
  },
  SMEDEREVO_DANUBE: {
    fileTitle: 'File:Forteresse de Smederevo.jpg',
    thumbUrl: './sheets/preview_b3_smederevo_danube.jpg',
    fullUrl: 'https://upload.wikimedia.org/wikipedia/commons/d/d9/Forteresse_de_Smederevo.jpg',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Forteresse_de_Smederevo.jpg',
    author: 'Yoann.gonthier',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    dimensions: '6048×4032 (3:2)',
  },
  BAJRAKLI_MOSQUE: {
    fileTitle: 'File:Bajrakli džamija 01.jpg',
    thumbUrl: './sheets/preview_b3_bajrakli_mosque.jpg',
    fullUrl: 'https://upload.wikimedia.org/wikipedia/commons/a/a8/Bajrakli_d%C5%BEamija_01.jpg',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Bajrakli_džamija_01.jpg',
    author: 'Kec_foto',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    dimensions: '5184×3456 (3:2)',
  },
  VRNJACKA_BELIMARKOVIC: {
    fileTitle: 'File:Zamak Belimarkovića u Vrnjačkoj Banji - centralni pogled.jpg',
    thumbUrl: './sheets/preview_b3_vrnjacka_belimarkovic.jpg',
    fullUrl: 'https://upload.wikimedia.org/wikipedia/commons/b/b3/Zamak_Belimarkovi%C4%87a_u_Vrnja%C4%8Dkoj_Banji_-_centralni_pogled.jpg',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Zamak_Belimarkovića_u_Vrnjačkoj_Banji_-_centralni_pogled.jpg',
    author: 'Sunce Niš',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    dimensions: '6000×4000 (3:2)',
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

// Per-assignment editorial evaluations verified directly against batch3_sheet_1..3.png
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
  // #01 Shared 3x — Vojvodina Salaš, Majkin Salaš, Zornića Kuća
  '72': {
    acc: 21, comp: 20, emo: 16, brand: 11, mob: 8,
    critique: 'Warm golden-hour feast table outside a thatched cottage, but AI-generated with rolling hills rather than flat Pannonian Vojvodina plains and duplicated across 3 separate venues.',
    priority: 22,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Commission authentic Vojvodina Salaš golden-hour courtyard feast',
      projectedScore: 91,
      sourceTier: 'Tier 1 — Local Editorial Commission',
      rationale: 'Keep this archetype distinct from specific venues (155, 163) with genuine flat Pannonian plain architecture, whitewashed walls, and authentic home-baked Vojvodina hospitality.',
      briefDetails: 'Shoot on a real Fruška Gora or Bačka salaš at golden hour (3:2, ≥2400px); candid long wooden table under walnut trees with linen, ceramic bowls, and flat Vojvodina horizon.',
    },
  },
  '155': {
    acc: 15, comp: 19, emo: 14, brand: 10, mob: 8,
    critique: 'Specific landmark venue (Majkin Salaš near Palić/Subotica) reusing the same generic AI thatched cottage as cards 72 and 163. Visitors expecting Majkin Salaš see a synthetic placeholder.',
    priority: 11,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Official / Commissioned Majkin Salaš (Palić) photography',
      projectedScore: 90,
      sourceTier: 'Tier 1 — Venue Press Kit or Local Editorial Shoot',
      rationale: 'Majkin Salaš has unmistakable whitewashed Pannonian architecture, reed roofs, shaded dining pergola, and orchard grounds that should be represented truthfully.',
      briefDetails: 'Obtain press-cleared high-res exterior & courtyard dining photograph of Majkin Salaš (Palić, ≥2400×1600, natural late-afternoon sun, zero watermarks).',
    },
  },
  '163': {
    acc: 10, comp: 19, emo: 14, brand: 11, mob: 8,
    critique: 'Geographic & architectural mismatch: Zornića Kuća is a Šumadija country estate in Baćevac (near Belgrade), NOT a thatched Vojvodina salaš. Also shared 3× with cards 72 and 155.',
    priority: 8,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Official / Commissioned Zornića Kuća (Baćevac) estate photography',
      projectedScore: 90,
      sourceTier: 'Tier 1 — Venue Press Kit or Local Editorial Shoot',
      rationale: 'Zornića Kuća is famous for its manicured green lawns, traditional Šumadija timber-and-whitewash porches, and Kosmaj views — completely distinct from Vojvodina.',
      briefDetails: 'Request official estate terrace or orchard-lawn dining photograph from Zornića Kuća (3:2 landscape, ≥2400px, warm afternoon light).',
    },
  },

  // #02 Shared 2x — Vrnjačka Banja & PKG-024
  '4': {
    acc: 15, comp: 19, emo: 15, brand: 11, mob: 8,
    critique: 'Synthetic AI rendering of a fictional generic Central European Neo-Baroque palace that does not exist in Vrnjačka Banja, duplicated with PKG-024.',
    priority: 12,
    replacement: {
      type: 'COMMONS_CANDIDATE',
      label: 'Real Zamak Belimarković — Vrnjačka Banja (CC BY-SA 4.0, Self-Host in Phase 1C)',
      ...COMMONS.VRNJACKA_BELIMARKOVIC,
      projectedScore: 83,
      sourceTier: 'Tier 2 — Verified Wikimedia Commons (Self-Host)',
      rationale: 'Replaces the fictional AI palace with a crisp 6000×4000 photograph of Vrnjačka Banja’s real 19th-century Belimarković Castle framed by park trees.',
    },
  },
  'PKG-024': {
    acc: 15, comp: 19, emo: 15, brand: 11, mob: 8,
    critique: 'Duplicate synthetic AI palace from card 4; fails to show Vrnjačka Banja’s real thermal springs, Roman mineral pavilion, or spa heritage.',
    priority: 13,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Dedicated Vrnjačka Banja Thermal Pavilion & Mineral Springs photograph',
      projectedScore: 88,
      sourceTier: 'Tier 1 — Local Editorial / Spa Partner Photography',
      rationale: 'Differentiates the Wellness Package card from the main town card (4) by focusing on Vrnjačka Banja’s warm mineral water ritual and historic spa park.',
      briefDetails: 'Shoot Merkur Thermal Pavilion, Bridge of Love riverfront promenade, or warm mineral spring stone basin in morning mist (3:2 landscape, ≥2400px).',
    },
  },

  // #03 Shared 2x — Distillery Zarić & Žestival Užice
  '11': {
    acc: 22, comp: 20, emo: 15, brand: 12, mob: 8,
    critique: 'Polished AI composition of copper pot stills with legible "ZARIĆ" signage; communicates modern craft distillation well, though synthetic rather than real Kosjerić distillery photography.',
    priority: 24,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Official Distillery Zarić (Kosjerić) copper still room & tasting cellar',
      projectedScore: 90,
      sourceTier: 'Tier 1 — Official Partner Media Kit',
      rationale: 'As a named flagship Serbian distillery, official real-world copper pot still & oak-barrel cellar photography elevates authenticity from AI-adjacent to Condé Nast standard.',
      briefDetails: 'Obtain high-res editorial still-house & tasting room photography directly from Destilerija Zarić press kit (landscape 3:2, ≥2400px).',
    },
  },
  'rec-draft-zestival-uzice': {
    acc: 8, comp: 18, emo: 13, brand: 11, mob: 8,
    critique: 'Venue & brand mismatch: Žestival Užice is an open-air traditional rakija & folklore festival on Užice’s main square, NOT an indoor automated factory branded "ZARIĆ".',
    priority: 6,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Authentic Žestival Užice / Western Serbia craft rakija tasting atmosphere',
      projectedScore: 87,
      sourceTier: 'Tier 1 — Užice Tourism Board / Editorial Shoot',
      rationale: 'Eliminates commercial brand confusion with Distillery Zarić and conveys the festive open-air cultural heritage of Western Serbia’s premier rakija festival.',
      briefDetails: 'Source authorized Žestival Užice festival tasting tables, traditional copper kazan / wooden barrels, or sunlit Užice square evening ambiance (3:2, ≥2400px).',
    },
  },

  // #04 Shared 2x — Đavolja Varoš & PKG-017
  '13': {
    acc: 25, comp: 21, emo: 16, brand: 11, mob: 8,
    critique: 'Strong visual drama capturing the iron-rich red eroded earth pyramids and stone caps of Đavolja Varoš under crisp contrast. Effective hero for mobile discovery.',
    priority: 39,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Đavolja Varoš hero (81/100 Premium)',
      projectedScore: 81,
      sourceTier: 'Current Validated Asset',
      rationale: 'Geographically convincing composition, strong visual hook, and clean mobile crop. Reserve replacement budget for genuine defects while differentiating PKG-017.',
    },
  },
  'PKG-017': {
    acc: 22, comp: 20, emo: 16, brand: 11, mob: 8,
    critique: 'Exact duplicate of card 13; omits the Prolom Mineral Sanctuary thermal wellness half of this two-pillar package.',
    priority: 25,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Differentiated Radan Mountain / Đavolja Varoš golden-hour vista for PKG-017',
      projectedScore: 88,
      sourceTier: 'Tier 1 — Regional Editorial Shoot',
      rationale: 'Eliminates card-to-card repetition with card 13 while highlighting the dramatic southern Serbian sanctuary pairing.',
      briefDetails: 'Wide golden-hour perspective of Đavolja Varoš shrouded in warm late light or serene Radan Mountain mineral sanctuary terrace (3:2, ≥2400px).',
    },
  },

  // #05 Shared 2x — Lazarev Canyon & 103 Wild Karst
  '48': {
    acc: 25, comp: 21, emo: 17, brand: 11, mob: 8,
    critique: 'Sweeping high-angle vista of sheer limestone canyon walls and autumn forest canopy — strong sense of scale and wild Eastern Serbian discovery.',
    priority: 41,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Lazarev Canyon hero (82/100 Premium)',
      projectedScore: 82,
      sourceTier: 'Current Validated Asset',
      rationale: 'Atmospheric, dramatic, and cleanly framed at 1408×768 with strong mobile readability. Differentiate card 103 instead.',
    },
  },
  '103': {
    acc: 21, comp: 20, emo: 16, brand: 11, mob: 8,
    critique: 'Exact duplicate of Lazarev Canyon (48), missing the Zlot Caves (Lazareva Pećina) subterranean karst dimension named in the card title.',
    priority: 26,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Dedicated Lazareva Pećina (Zlot Cave) illuminated limestone chamber / canyon mouth',
      projectedScore: 88,
      sourceTier: 'Tier 1 — Eastern Serbia Editorial Photography',
      rationale: 'Breaks visual duplication with card 48 and showcases the extraordinary karst cave architecture of Zlot.',
      briefDetails: 'Shoot atmospheric natural-stone cavern formations of Lazareva Pećina with subtle warm lighting (avoid neon cave LEDs; 3:2 landscape, ≥2400px).',
    },
  },

  // #06 Shared 2x — Divčibare Air Spa & Gostoljublje Rural Household
  '50': {
    acc: 24, comp: 22, emo: 17, brand: 12, mob: 8,
    critique: 'Serene sunlit Maljen pine forest trail with soft golden light rays — evokes pure mountain air and understated Aman-style tranquility.',
    priority: 42,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Divčibare Air Spa pine forest hero (83/100 Premium)',
      projectedScore: 83,
      sourceTier: 'Current Validated Asset',
      rationale: 'High emotional serenity, refined natural palette, and strong fit for an air-spa mountain sanctuary. Reassign card 164 so this image is exclusive to Divčibare.',
    },
  },
  '164': {
    acc: 12, comp: 21, emo: 14, brand: 10, mob: 7,
    critique: 'Subject mismatch & duplicate of Divčibare (50): Gostoljublje Rural Household is an acclaimed ethno-village retreat with traditional wooden vajati cabins and home hospitality, yet the photo shows only an empty forest trail with zero cabins.',
    priority: 9,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Official / Commissioned Gostoljublje (Mionica / Maljen) vajati cabins & terrace',
      projectedScore: 90,
      sourceTier: 'Tier 1 — Official Venue Press Kit / Editorial Shoot',
      rationale: 'Showcases the actual wooden vajati architecture, orchard meadows, and mountain-edge pool that make Gostoljublje one of Serbia’s premier rural households.',
      briefDetails: 'Photograph traditional timber vajati cottages of Gostoljublje nestled against Maljen green slopes in soft morning sun (3:2 landscape, ≥2400px).',
    },
  },

  // #07 Shared 2x — Oplenac & 125 Royal Serbia
  '56': {
    acc: 24, comp: 20, emo: 17, brand: 12, mob: 8,
    critique: 'Luminous golden-mosaic interior echoing St. George’s Church at Oplenac; conveys imperial craftsmanship and sacred architectural awe.',
    priority: 38,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Oplenac Mausoleum mosaic hero (81/100 Premium)',
      projectedScore: 81,
      sourceTier: 'Current Validated Asset',
      rationale: 'Rich warm palette and high editorial impact suitable for Oplenac’s flagship card; differentiate card 125 with Royal Winery / white marble exterior.',
    },
  },
  '125': {
    acc: 21, comp: 20, emo: 16, brand: 11, mob: 8,
    critique: 'Exact duplicate of card 56; misses the Royal Vineyard & Historic King’s Winery (Kraljeva Vinarija) dimension of this half-day curated journey.',
    priority: 27,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Oplenac White-Marble Exterior & Royal Vineyard / King’s Winery Cellar',
      projectedScore: 89,
      sourceTier: 'Tier 1 — Šumadija Heritage Editorial Shoot',
      rationale: 'Creates immediate visual separation from card 56 while introducing Šumadija’s royal winemaking heritage.',
      briefDetails: 'Shoot either the white Venčac-marble domes of St. George’s Church rising above Oplenac vineyards or the historic stone-arched barrels of Kraljeva Vinarija (3:2, ≥2400px).',
    },
  },

  // #08 Shared 2x — Gostuša & 129 Serbia Before the Crowds
  '59': {
    acc: 25, comp: 21, emo: 17, brand: 11, mob: 8,
    critique: 'Evocative Stara Planina stone-slate roofed village ("Kameno selo") framed against dramatic Balkan ridges — conveys deep authenticity and timeless discovery.',
    priority: 40,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Gostuša Stone Village hero (82/100 Premium)',
      projectedScore: 82,
      sourceTier: 'Current Validated Asset',
      rationale: 'Captures the distinct dry-stone roofs and mountain isolation of Gostuša effectively. Differentiate card 129 so Gostuša stands uniquely on its own.',
    },
  },
  '129': {
    acc: 21, comp: 20, emo: 16, brand: 11, mob: 8,
    critique: 'Exact duplicate of card 59 (Gostuša). "Serbia Before the Crowds" needs its own distinct uncrowded heritage/village narrative frame.',
    priority: 28,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Distinctive off-the-beaten-path Eastern/Western Serbia village morning vista',
      projectedScore: 88,
      sourceTier: 'Tier 1 — Local Editorial Photography',
      rationale: 'Prevents visual repetition on Explore feeds and reinforces the promise of quiet, unhurried discovery.',
      briefDetails: 'Dawn mist lifting over a quiet historic Serbian hill village (e.g., Tršić, Rogljevo stone wine cellars, or Stara Planina shepherd trail; 3:2, ≥2400px).',
    },
  },

  // #09 Shared 2x — Via Ferrata Kablar & 110 Above the Meanders
  '81': {
    acc: 26, comp: 21, emo: 17, brand: 12, mob: 8,
    critique: 'Dynamic cliffside via ferrata ascent directly overlooking the iconic West Morava meanders of Ovčar-Kablar Gorge — exact subject match and thrilling editorial composition.',
    priority: 44,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Via Ferrata Kablar hero (84/100 Premium)',
      projectedScore: 84,
      sourceTier: 'Current Validated Asset',
      rationale: 'Accurately depicts the activity, gear, and unmistakable Ovčar-Kablar river horseshoe below. Make this image exclusive to card 81.',
    },
  },
  '110': {
    acc: 15, comp: 20, emo: 14, brand: 10, mob: 7,
    critique: 'Experience & accessibility mismatch + duplicate of card 81: "Above the Meanders (Kablar Viewpoint Experience)" is a serene scenic lookout journey, NOT a technical vertical cliff climb in helmets and harnesses.',
    priority: 10,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Serene Kablar Summit Panorama over the West Morava Meanders (No Climbing Gear)',
      projectedScore: 91,
      sourceTier: 'Tier 1 — National Geographic-Caliber Landscape Photography',
      rationale: 'Eliminates intimidating rock-climbing imagery from a tranquil panoramic viewpoint experience and removes exact duplication with card 81.',
      briefDetails: 'Shoot golden-hour or sunrise mist above the sweeping S-bend West Morava meanders from the Kablar lookout platform — serene, expansive, accessible luxury feel (3:2, ≥2400px).',
    },
  },

  // #10 Shared 2x — Prolom Banja Medical & 147 Southern Serbia in Slow Time
  '147': {
    acc: 22, comp: 21, emo: 17, brand: 12, mob: 8,
    critique: 'Calm steaming infinity thermal pool against lush green mountain forest — strong Aman/Therme Vals serenity, though contains subtle AI lettering "PROLOM BANJA" on the concrete wall and is duplicated with card 92.',
    priority: 36,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain for 147 (80/100 Premium) or upgrade with official Prolom thermal photography',
      projectedScore: 80,
      sourceTier: 'Current Validated Asset (Optional Official Upgrade)',
      rationale: 'Strongest luxury wellness mood in the thermal cluster; retaining here while replacing card 92 breaks duplication.',
    },
  },
  '92': {
    acc: 20, comp: 20, emo: 16, brand: 12, mob: 8,
    critique: 'Exact duplicate of card 147 with subtle synthetic "PROLOM BANJA" wall text; medical recovery package deserves an authentic Prolom Banja wellness/mineral facility photograph.',
    priority: 29,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Official Prolom Banja Wellness Center / Radan Spa interior & hydrotherapy suite',
      projectedScore: 88,
      sourceTier: 'Tier 1 — Official Prolom Banja / Planinka Press Kit',
      rationale: 'Separates the Medical Recovery package (92) from the Slow-Time retreat (147) with real verified medical-spa architecture.',
      briefDetails: 'Request licensed high-res photography of Prolom Banja’s real indoor/outdoor thermal pools and mineral hydrotherapy sanctuary from Planinka AD (3:2, ≥2400px).',
    },
  },

  // #11 Shared 2x — CRITICAL AUTO-FAIL Poster Collage!
  '94': {
    acc: 8, comp: 5, emo: 6, brand: 5, mob: 4,
    critique: 'CRITICAL DEFECT (Poster Collage Auto-Fail): Renders a busy 14-thumbnail tourist brochure poster titled "THE SERBIAN SPA HERITAGE" with microscopic unreadable text, map graphic, and "VRNJAČKA BANJA / SOKOBANJA" stamps. Completely unreadable on mobile and incompatible with IDEMO’s Editorial Luxury standard.',
    priority: 2,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Single-frame luxury thermal spa sanctuary hero for Serbian Thermal Spa Grand Tour',
      projectedScore: 90,
      sourceTier: 'Tier 1 — Editorial Spa Commission / Partner Kit',
      rationale: 'Replaces a cluttered multi-photo infographic collage with one serene, museum-grade editorial photograph worthy of Relais & Châteaux.',
      briefDetails: 'Single clean full-bleed photograph: steaming outdoor mineral pool framed by stone colonnade or historic spa bathhouse architecture in dawn mist (zero text overlays, 3:2, ≥2400px).',
    },
  },
  '146': {
    acc: 0, comp: 5, emo: 6, brand: 4, mob: 4,
    critique: 'CRITICAL AUTO-FAIL (0/30 Accuracy + Poster Collage): Uses the same 14-thumbnail "VRNJAČKA BANJA / SOKOBANJA" infographic poster for LUKOVSKA BANJA (Kopaonik slopes) — Lukovska Banja does not even appear on the poster!',
    priority: 1,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Authentic Lukovska Banja outdoor mountain thermal pool (Kopaonik slopes)',
      projectedScore: 91,
      sourceTier: 'Tier 1 — Official Lukovska Banja (Planinka AD) / Editorial Shoot',
      rationale: 'Lukovska Banja is Serbia’s highest mountain thermal spa (681m) famous for steaming outdoor geothermal pools surrounded by pine ridges and autumn/winter mist.',
      briefDetails: 'Photograph Hotel Bela Jela / Jelak steaming outdoor thermal pool at Lukovska Banja with Kopaonik forest backdrop in morning vapor (zero signage/collages, 3:2, ≥2400px).',
    },
  },

  // #12 — Lepenski Vir
  '20': {
    acc: 26, comp: 22, emo: 16, brand: 12, mob: 8,
    critique: 'Accurate architectural depiction of the sweeping glazed timber-and-steel Lepenski Vir museum shelter overlooking the Danube Iron Gate cliffs. Crisp daylight balance and refined composition.',
    priority: 45,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Lepenski Vir hero (84/100 Premium)',
      projectedScore: 84,
      sourceTier: 'Current Validated Asset',
      rationale: 'Accurately represents the landmark museum architecture and its dramatic Danube riverbank setting with strong editorial polish.',
    },
  },

  // #13 — Sirogojno Hand-Knitted Wool
  '66': {
    acc: 23, comp: 22, emo: 16, brand: 13, mob: 8,
    critique: 'Tactile, richly lit craft composition of hand-knitted wool sweaters stacked on weathered Zlatibor timber in morning sun. Slight Nordic motif blend, yet communicates authentic artisanal heritage warmly.',
    priority: 41,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Sirogojno Wool craft hero (82/100 Premium)',
      projectedScore: 82,
      sourceTier: 'Current Validated Asset',
      rationale: 'Warm, tactile Kinfolk/Monocle craft styling with excellent mobile legibility and understated luxury restraint.',
    },
  },

  // #14 — Guča Trumpet Festival
  '70': {
    acc: 22, comp: 18, emo: 15, brand: 10, mob: 8,
    critique: 'Captures joyful Serbian brass-band energy around rustic tables, but displays an AI-generated "GUČA 2024" banner (already dated) and minor synthetic crowd facial artifacts.',
    priority: 20,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Timeless documentary photograph of Guča brass musicians (no dated year banner)',
      projectedScore: 88,
      sourceTier: 'Tier 1 — Documentary / Festival Press Photography',
      rationale: 'Eliminates dated "2024" synthetic signage and replaces AI crowd faces with authentic National Geographic-grade Serbian brass craft.',
      briefDetails: 'Tight warm golden-hour editorial shot of gleaming brass trumpets & flugelhorns in motion at Dragačevo/Guča — shallow depth of field, timeless, no year-stamped banners (3:2, ≥2400px).',
    },
  },

  // #15 — Maglič Fortress
  '115': {
    acc: 26, comp: 18, emo: 15, brand: 11, mob: 8,
    critique: 'Authentic 1920×1443 photograph of medieval Maglič Fortress crowning its ridge. Technically solid and genuine, but harsh midday lighting and tight upward angle omit the dramatic Ibar River valley named in the title.',
    priority: 30,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Golden-hour wide landscape of Maglič Fortress above the Ibar River Gorge',
      projectedScore: 91,
      sourceTier: 'Tier 1 — Regional Landscape Commission (Retain Interim)',
      rationale: 'Current photo is real and acceptable as an interim asset, but a wider golden-hour vantage showing both the fortress and the winding Ibar gorge below will elevate this to Condé Nast standard.',
      briefDetails: 'Shoot Maglič from the opposite ridge at late afternoon/golden hour with the silver ribbon of the Ibar River curving around the fortress spur (3:2, ≥2400px).',
    },
  },

  // #16 — Bač Fortress
  '118': {
    acc: 26, comp: 18, emo: 14, brand: 11, mob: 6,
    critique: 'Authentic photograph of Bač Fortress keep & brick ruins, BUT extreme 1920×681 panoramic strip (2.82:1 aspect ratio) causes severe horizontal cropping and resolution loss inside mobile cards.',
    priority: 17,
    replacement: {
      type: 'COMMONS_CANDIDATE',
      label: 'Golden-light Bač Fortress Keep & Ramparts — Standard 4:3 High-Res (CC BY-SA 4.0, Self-Host)',
      ...COMMONS.BAC_FORTRESS,
      projectedScore: 85,
      sourceTier: 'Tier 2 — Verified Wikimedia Commons (Self-Host)',
      rationale: 'Replaces the ultra-wide 2.82:1 strip with a rich 5563×4031 (1.38:1) sunlit photograph capturing the warm medieval brickwork, dramatic sky, and full keep tower cleanly in mobile cards.',
    },
  },

  // #17 — Smederevo Fortress + Danube
  '120': {
    acc: 23, comp: 16, emo: 13, brand: 11, mob: 8,
    critique: 'Real 1920×1403 photograph of Smederevo Fortress towers, but flat washed-out overcast grey sky, dull gravel foreground, and ZERO Danube River visible despite the title "A Danube Afternoon Beyond Belgrade".',
    priority: 16,
    replacement: {
      type: 'COMMONS_CANDIDATE',
      label: 'Smederevo Fortress Ramparts overlooking the Blue Danube (CC BY-SA 4.0, Self-Host)',
      ...COMMONS.SMEDEREVO_DANUBE,
      projectedScore: 84,
      sourceTier: 'Tier 2 — Verified Wikimedia Commons (Self-Host)',
      rationale: 'Crisp 6048×4032 photograph framing Smederevo’s medieval Small Town walls directly beside the sunlit cobalt-blue Danube River under clear sky.',
    },
  },

  // #18 — Novi Pazar Cultural Journey
  '123': {
    acc: 18, comp: 9, emo: 10, brand: 9, mob: 6,
    critique: 'SEVERE VISUAL DEFECT: Vertical portrait (2736×3648, 3:4) cropped into landscape cards leaving only the top dome & minaret under a gloomy sky with TWO thick black overhead power cables slicing straight across the dome. Zero bazaar atmosphere.',
    priority: 5,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Clean golden-hour Novi Pazar Old Bazaar (Stara Čaršija) & Altun-Alem Mosque (Landscape)',
      projectedScore: 90,
      sourceTier: 'Tier 1 — Editorial Heritage Shoot (Sandžak)',
      rationale: 'Commons Altun-Alem photos also suffered from utility wires. A bespoke golden-hour landscape framing the cobblestone Ottoman bazaar, copper coffee craftsmanship, or clean courtyard dome of Altun-Alem Mosque is essential.',
      briefDetails: 'Horizontal 3:2 shot (≥2400px) in warm sunset light: either Altun-Alem stone mosque courtyard framed free of power cables or Stara Čaršija historic wooden shops & minaret skyline.',
    },
  },

  // #19 — Kragujevac Industrial-Modernist Story
  '131': {
    acc: 16, comp: 11, emo: 11, brand: 10, mob: 6,
    critique: 'LOW-RES & OBSTRUCTED (800×600): Cold grey snowy snapshot of Amidža Konak with a massive concrete pillar and dark tree trunk blocking the right third of the building — and fails to tell Kragujevac’s "Industrial-Modernist Story".',
    priority: 7,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'High-res Knežev Arsenal (Prince’s Arsenal) red-brick industrial heritage or First Gymnasium',
      projectedScore: 89,
      sourceTier: 'Tier 1 — Architectural Editorial Shoot (Šumadija)',
      rationale: 'Knežev Arsenal’s 19th-century red-brick industrial foundry halls and chimney towers directly embody "The City that Built Modern Serbia" far better than an obstructed winter snapshot.',
      briefDetails: 'Shoot Knežev Arsenal historic brick architecture or Šumarice sculptural modernist memorial pavilion in clean warm light (3:2 landscape, ≥2400px, unobstructed facades).',
    },
  },

  // #20 — Museum of Contemporary Art Belgrade
  '149': {
    acc: 29, comp: 23, emo: 16, brand: 11, mob: 8,
    critique: 'Authentic, razor-sharp 1920×1238 architectural photograph of Belgrade’s iconic 1965 crystal-faceted Museum of Contemporary Art against a clean cobalt sky. Zero clutter, Monocle-grade architectural clarity.',
    priority: 48,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Museum of Contemporary Art hero (87/100 Premium)',
      projectedScore: 87,
      sourceTier: 'Current Validated Asset (Real Photograph)',
      rationale: 'Exemplary real-world architectural photography with crisp geometry, accurate identity, and perfect mobile framing.',
    },
  },

  // #21 — Princess Ljubica’s Residence
  '150': {
    acc: 28, comp: 22, emo: 16, brand: 11, mob: 8,
    critique: 'Real 1920×1285 sunlit photograph of Konak Kneginje Ljubice framed naturally by lush green courtyard trees. Warm, inviting, historically accurate Belgrade heritage photography.',
    priority: 46,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Princess Ljubica’s Residence hero (85/100 Premium)',
      projectedScore: 85,
      sourceTier: 'Current Validated Asset (Real Photograph)',
      rationale: 'Authentic daylight framing, rich Balkan-Ottoman architectural detail, and generous breathing room for mobile cards.',
    },
  },

  // #22 — Nebojša Tower
  '151': {
    acc: 24, comp: 13, emo: 11, brand: 10, mob: 7,
    critique: 'Real photograph of Nebojša Tower, BUT the entire lower half is dominated by a multi-lane asphalt highway, passing cars, metallic crash barrier, and bare winter twigs — undermining luxury travel appeal.',
    priority: 14,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Clean riverside / Kalemegdan-rampart angle of Nebojša Tower (zero highway & guardrail)',
      projectedScore: 88,
      sourceTier: 'Tier 1 — Belgrade Architectural Shoot',
      rationale: 'Shooting from the Lower Town grassy parkland or Danube riverside promenade eliminates the car roadway and guardrail, restoring Nebojša Tower’s historic dignity.',
      briefDetails: 'Golden-hour 3:2 photograph (≥2400px) of Nebojša Tower framed from the Kalemegdan Lower Town walls or riverside path with warm limestone glow and zero motor traffic.',
    },
  },

  // #23 — Bajrakli Mosque
  '153': {
    acc: 26, comp: 16, emo: 13, brand: 11, mob: 6,
    critique: 'Authentic warm limestone photograph of Dorćol’s historic Bajrakli Mosque, but vertical portrait orientation (1920×2560, 3:4) clips the minaret spire and courtyard base in landscape Explore cards.',
    priority: 18,
    replacement: {
      type: 'COMMONS_CANDIDATE',
      label: 'Full-frame Landscape Bajrakli Mosque with Complete Minaret (CC BY-SA 4.0, Self-Host)',
      ...COMMONS.BAJRAKLI_MOSQUE,
      projectedScore: 81,
      sourceTier: 'Tier 2 — Verified Wikimedia Commons (Self-Host)',
      rationale: 'Replaces the cropped portrait photo with a clean 5184×3456 (3:2 landscape) photograph preserving the complete stone minaret and historic octagonal dome.',
    },
  },

  // #24 — Sombor Tamburica Lutherie Workshops
  'G-04': {
    acc: 27, comp: 23, emo: 17, brand: 11, mob: 8,
    critique: 'Museum-grade studio photograph of a handcrafted wooden tamburica against a deep dark ground — extraordinary wood-grain detail, understated luxury, and Kinfolk/Monocle editorial restraint.',
    priority: 47,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Sombor Tamburica craft hero (86/100 Premium)',
      projectedScore: 86,
      sourceTier: 'Current Validated Asset (Real Studio Photography)',
      rationale: 'Already satisfies IDEMO’s international editorial photography benchmark; zero rework needed.',
    },
  },

  // #25 — Wines from the Sands (Subotica)
  '9': {
    acc: 24, comp: 22, emo: 17, brand: 12, mob: 8,
    critique: 'Sunlit sandy-soil vineyard rows leading toward a Secessionist-inspired wine estate (evoking Subotica-Horgoš sands / Zvonko Bogdan). Warm, distinctive terroir storytelling.',
    priority: 43,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Subotica Sand Wines hero (83/100 Premium)',
      projectedScore: 83,
      sourceTier: 'Current Validated Asset',
      rationale: 'Visually communicates the literal sandy terroir and Art Nouveau Vojvodina winery character clearly on mobile.',
    },
  },

  // #26 — Homa Restaurant
  '27': {
    acc: 22, comp: 22, emo: 17, brand: 13, mob: 8,
    critique: 'Refined, sunlit contemporary fine-dining table with matte stoneware ceramics and architectural steel windows — strong Monocle / Relais & Châteaux mood (AI interior rather than verified Dorćol Homa room).',
    priority: 37,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Homa editorial hero (82/100 Premium; optional real venue upgrade)',
      projectedScore: 82,
      sourceTier: 'Current Validated Asset (Optional Venue Press Kit)',
      rationale: 'High brand fit and restraint. Creator may optionally flag "Request Custom Photo" if official Dorćol Homa interior photography is preferred in Phase 1C.',
    },
  },

  // #27 — Tri Šešira (Skadarlija)
  '33': {
    acc: 25, comp: 21, emo: 18, brand: 12, mob: 8,
    critique: 'Warm twilight cobblestones, blooming flower boxes, strolling musicians, and accurately spelled Serbian Cyrillic signage ("КАФАНА / ТРИ ШЕШИРА / РЕСТОРАН / СКАДАРЛИЈА"). Genuine Skadarlija magic.',
    priority: 45,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Tri Šešira Skadarlija hero (84/100 Premium)',
      projectedScore: 84,
      sourceTier: 'Current Validated Asset',
      rationale: 'Emotionally magnetic, accurately spelled, and faithfully conveys Belgrade’s bohemian quarter.',
    },
  },

  // #28 — Ambar Restaurant
  '37': {
    acc: 22, comp: 20, emo: 17, brand: 13, mob: 8,
    critique: 'Warm dusk fine-dining atmosphere overlooking the Sava River and illuminated bridge — polished upscale dining tone fitting Beton Hala’s modern Balkan flagship.',
    priority: 35,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Ambar riverfront hero (80/100 Premium; optional venue kit upgrade)',
      projectedScore: 80,
      sourceTier: 'Current Validated Asset (Optional Venue Press Kit)',
      rationale: 'Strong upscale editorial mood and riverfront context. Optional official Ambar Beton Hala press-kit upgrade only if desired.',
    },
  },

  // #29 — Salon 1905
  '42': {
    acc: 25, comp: 21, emo: 17, brand: 13, mob: 8,
    critique: 'Opulent gilded Neo-Baroque grand staircase, vaulted ceiling frescoes, and crystal chandelier capturing the historic Geozavod Belgrade Cooperative atmosphere of Salon 1905.',
    priority: 44,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Salon 1905 hero (84/100 Premium)',
      projectedScore: 84,
      sourceTier: 'Current Validated Asset',
      rationale: 'Communicates fine-dining grandeur and historical Belgrade architecture seamlessly.',
    },
  },

  // #30 — Comunale Caffè e Cucina
  '47': {
    acc: 23, comp: 21, emo: 16, brand: 13, mob: 8,
    critique: 'Brick-vaulted industrial-chic Beton Hala dining room with warm pendant lighting, river vista, and clean "COMUNALE CAFFÈ E CUCINA" counter signage.',
    priority: 39,
    replacement: {
      type: 'RETAIN_CURRENT',
      label: 'Retain current Comunale Beton Hala hero (81/100 Premium)',
      projectedScore: 81,
      sourceTier: 'Current Validated Asset',
      rationale: 'Cohesive interior palette, accurate Beton Hala vaulted-brick character, and legible uncluttered composition.',
    },
  },

  // #31 — Nišville Jazz Festival
  '101': {
    acc: 17, comp: 20, emo: 16, brand: 11, mob: 7,
    critique: 'Attractive candlelit stone-arch jazz quartet dinner, BUT Nišville is one of Europe’s premier open-air summer jazz festivals inside Niš Fortress — NOT an intimate 4-table indoor wine cellar.',
    priority: 19,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Authentic open-air Nišville Jazz Festival night stage inside Niš Fortress',
      projectedScore: 89,
      sourceTier: 'Tier 1 — Official Nišville Press Archive / Documentary Shoot',
      rationale: 'Captures the real cultural scale and summer night magic of international jazz framed by historic Ottoman stone ramparts in Niš.',
      briefDetails: 'Obtain press-cleared night photograph of Nišville main stage or brass/saxophone soloist lit warmly against Niš Fortress stone walls under open sky (3:2, ≥2400px).',
    },
  },

  // #32 — Belgrade Beer Fest
  '102': {
    acc: 20, comp: 20, emo: 16, brand: 11, mob: 8,
    critique: 'Strong Ušće Park & illuminated Kalemegdan confluence setting at night, but the AI-generated stage banner visibly reads "UŠĆE FEST 2024" (wrong festival name + outdated year).',
    priority: 21,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Authentic Belgrade Beer Fest night concert / craft-beer park twilight photography',
      projectedScore: 86,
      sourceTier: 'Tier 1 — Official Festival Press Kit / Editorial Shoot',
      rationale: 'Removes fabricated "UŠĆE FEST 2024" AI text and delivers timeless Belgrade summer festival atmosphere.',
      briefDetails: 'Wide atmospheric dusk/night shot of live music crowd at Ušće confluence with Kalemegdan lit across the Sava — zero dated year banners (3:2, ≥2400px).',
    },
  },

  // #33 — CRITICAL AUTO-FAIL: The Return of Prokupac (Toplica Wine Journey)
  '138': {
    acc: 0, comp: 10, emo: 7, brand: 8, mob: 7,
    critique: 'CRITICAL AUTO-FAIL (0/30 Accuracy): For "The Return of Prokupac (Toplica Wine Journey)", this photo shows an empty, shaded grey asphalt park road with rusty brown wooden fencing and dead leaves — ZERO vineyards, ZERO Prokupac grapes, ZERO wine, ZERO winery!',
    priority: 3,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Authentic Toplica / Župa Prokupac hillside vineyards & dark-ruby wine tasting',
      projectedScore: 92,
      sourceTier: 'Tier 1 — Toplica Wine Region (Toplički Vinogradi / Doja) Press Kit or Shoot',
      rationale: 'Prokupac is Serbia’s flagship indigenous red grape; this hero must showcase sun-drenched Toplica vineyard slopes or an atmospheric barrel-cellar glass of deep ruby Prokupac.',
      briefDetails: 'Commission or license high-res golden-hour photograph from Toplički Vinogradi or Vinarija Doja (Blace/Prokuplje): sunlit old-vine Prokupac rows or editorial tasting glass overlooking Toplica hills (3:2, ≥2400px).',
    },
  },

  // #34 — Donja Lokošnica (The Village that Turns Red)
  '139': {
    acc: 28, comp: 17, emo: 16, brand: 10, mob: 7,
    critique: 'Genuine, unmistakable documentary photo of thousands of crimson dried paprika strings blanketing a stone facade in Donja Lokošnica. Authentic cultural gold, slightly held back by flat overcast exposure and grey cinderblock wall corner.',
    priority: 31,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Golden-hour editorial upgrade of Donja Lokošnica paprika walls (Retain Interim)',
      projectedScore: 91,
      sourceTier: 'Tier 1 — National Geographic-Caliber Autumn Commission (Sept–Oct)',
      rationale: 'Current documentary photo is geographically authentic and visually memorable (safe to retain until autumn harvest), while a warm golden-hour editorial composition will turn this into an iconic signature IDEMO image.',
      briefDetails: 'Shoot during September–October harvest in Donja Lokošnica (near Leskovac): low-angle golden afternoon sunlight raking across deep crimson hanging paprika curtains on traditional plaster walls (3:2, ≥2400px).',
    },
  },

  // #35 — CRITICAL AUTO-FAIL: Perkov Salaš (Neradin, Fruška Gora)
  '156': {
    acc: 0, comp: 10, emo: 7, brand: 11, mob: 8,
    critique: 'CRITICAL AUTO-FAIL (0/30 Accuracy): For "Perkov Salaš" (a celebrated rustic family farmstead & heritage ethno-restaurant on Fruška Gora), this photo shows an institutional beige village school/municipal street building with concrete utility poles and power lines!',
    priority: 4,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Authentic Perkov Salaš (Neradin) shaded orchard veranda & traditional Srem table',
      projectedScore: 91,
      sourceTier: 'Tier 1 — Official Perkov Salaš Family Archive / Editorial Shoot',
      rationale: 'Replaces a drab concrete street scene with the warm historic farmstead veranda, antique ceramics, home-baked Srem dishes, and Fruška Gora hillside charm that visitors actually travel to Neradin for.',
      briefDetails: 'Photograph Perkov Salaš’s authentic courtyard veranda, vintage farmstead facade, and laid wooden table under orchard shade in warm late-afternoon light (3:2, ≥2400px).',
    },
  },

  // #36 — Moravski Konaci (Velika Plana)
  '158': {
    acc: 27, comp: 19, emo: 15, brand: 10, mob: 8,
    critique: 'Real 3072×2304 photograph of Moravski Konaci’s signature arched timber bridges over the green lake with authentic Šumadija wooden cabins behind. Accurate and appealing, only slightly muted by overcast grey sky.',
    priority: 32,
    replacement: {
      type: 'ACQUISITION_BRIEF',
      label: 'Golden-hour warm-light upgrade of Moravski Konaci lake & timber bridges (Retain Interim)',
      projectedScore: 89,
      sourceTier: 'Tier 1 — Official Moravski Konaci Press Kit / Sunset Shoot',
      rationale: 'Solid authentic photograph safe to keep live while acquiring a warmer golden-hour / mirror-reflection sunset frame from the property.',
      briefDetails: 'Request sunlit golden-hour or warm twilight reflection photograph of Moravski Konaci’s timber lake bridges and historic watermill restaurant (3:2, ≥2400px).',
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
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function main() {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(OUT_DIR, 'batch3_dedup_manifest.json'), 'utf8')
  );

  const evaluations: EvaluatedAssignment[] = [];

  for (const g of manifest.groups) {
    const dims = g.width && g.height ? `${g.width}×${g.height}` : 'Unknown';
    const ratio = g.width && g.height ? (g.width / g.height).toFixed(2) : '?';

    for (const item of g.items) {
      const ev = EVAL_MAP[item.id];
      if (!ev) {
        throw new Error(`Missing visual evaluation for Batch 3 item ID: ${item.id} (${item.title})`);
      }
      const total = ev.acc + ev.comp + ev.emo + ev.brand + ev.mob;
      const tier = tierFor(total, ev.acc);
      evaluations.push({
        id: item.id,
        title: item.title,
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

  // Sort worst/highest priority first for fast Creator review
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
    phase: 'Phase 1B — Batch 3',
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
      remainingForBatch4: manifest.remainingForBatch4,
    },
    evaluations,
  };
  fs.writeFileSync(
    path.join(OUT_DIR, 'batch3_editorial_results.json'),
    JSON.stringify(jsonOutput, null, 2),
    'utf8'
  );

  // 2. CSV output
  const csvHeaders = [
    'Priority',
    'ID',
    'Title',
    'Surface',
    'Category',
    'Bucket',
    'Tile',
    'Filename',
    'Dimensions',
    'Aspect_Ratio',
    'Score_Accuracy_30',
    'Score_Composition_25',
    'Score_Emotion_20',
    'Score_Brand_15',
    'Score_Mobile_10',
    'Total_Score_100',
    'Editorial_Tier',
    'Recommended_Action',
    'Replacement_Type',
    'Proposed_Solution',
    'Projected_Score',
    'Source_License',
    'Source_Author',
    'Source_URL',
    'Visual_Critique',
    'Brief_Spec',
  ];
  const csvRows = [csvHeaders.map(csvCell).join(',')];
  for (const e of evaluations) {
    csvRows.push(
      [
        e.priorityRank,
        e.id,
        e.title,
        e.surface,
        e.category,
        e.bucket,
        `#${String(e.tileIndex).padStart(2, '0')}`,
        e.filename,
        e.dimensions,
        e.aspectRatio,
        e.scoreAccuracy,
        e.scoreComposition,
        e.scoreEmotion,
        e.scoreBrand,
        e.scoreMobile,
        e.totalScore,
        e.tier,
        e.editorialDecision,
        e.replacement.type,
        e.replacement.label,
        e.replacement.projectedScore ?? e.totalScore,
        e.replacement.license ?? '',
        e.replacement.author ?? '',
        e.replacement.sourcePageUrl ?? '',
        e.visualCritique,
        e.replacement.briefDetails ?? '',
      ]
        .map(csvCell)
        .join(',')
    );
  }
  fs.writeFileSync(path.join(OUT_DIR, 'batch3_scoring_register.csv'), csvRows.join('\n'), 'utf8');

  // 3. Standalone Interactive HTML Visual Editorial Review Board
  const tierColors: Record<EditorialTier, string> = {
    EXCEPTIONAL: 'background:#E6F4EC;color:#14532D;border-color:#9DD4B4;',
    PREMIUM: 'background:#ECF5F0;color:#1E4D36;border-color:#B7D9C6;',
    IMPROVE: 'background:#FDF6E4;color:#854D0E;border-color:#E8D19A;',
    REPLACE: 'background:#FDECEC;color:#800020;border-color:#E8B4BE;',
  };
  const bucketLabels: Record<string, string> = {
    SHARED_CLUSTER_PRIORITY: 'Shared Cluster',
    HERITAGE_CULTURE: 'Heritage & Culture',
    GASTRONOMY_WINE: 'Gastronomy & Wine',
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
              <div class="filename-line"><code>${escapeHtml(e.filename)}</code> · Batch 3 Tile #${String(e.tileIndex).padStart(2, '0')}</div>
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
<title>IDEMO Serbia — Phase 1B (Batch 3) Visual Editorial Review</title>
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
    <div class="kicker">IDEMO SERBIA • PHASE 1B — BATCH 3 EDITORIAL REVIEW BOARD</div>
    <h1>Shared Clusters, Regional Heritage, Fortresses, Gastronomy &amp; Thermal Spas</h1>
    <p class="lead">
      Visually verified evaluation of 48 visitor-facing Serbia assignments (36 deduplicated unique assets). All 4 Wikimedia Commons replacement previews are cached locally for instant inspection and will be self-hosted into IDEMO Supabase Storage in Phase 1C (never hotlinked).
    </p>
    <div class="kpi-strip">
      <div class="kpi"><div class="v">${evaluations.length}</div><div class="l">Batch 3 Assignments (36 Unique)</div></div>
      <div class="kpi danger"><div class="v">${tierCounts.REPLACE}</div><div class="l">Replace (&lt;70 / 0/30 Fail)</div></div>
      <div class="kpi"><div class="v">${tierCounts.IMPROVE}</div><div class="l">Improve (70–79)</div></div>
      <div class="kpi good"><div class="v">${tierCounts.PREMIUM}</div><div class="l">Premium (80–89)</div></div>
      <div class="kpi good"><div class="v">${commonsReady}</div><div class="l">Verified Commons Ready</div></div>
      <div class="kpi"><div class="v">${editorialBriefs}</div><div class="l">Acquisition Briefs</div></div>
    </div>
  </div>
</header>

<div class="toolbar">
  <div class="toolbar-inner">
    <div class="filters">
      <select id="fBucket" onchange="applyFilters()">
        <option value="ALL">All Batch 3 Buckets (${evaluations.length})</option>
        <option value="SHARED_CLUSTER_PRIORITY">Shared Image Clusters (23)</option>
        <option value="HERITAGE_CULTURE">Regional Heritage &amp; Culture (13)</option>
        <option value="GASTRONOMY_WINE">Gastronomy &amp; Wine (12)</option>
      </select>
      <select id="fTier" onchange="applyFilters()">
        <option value="ALL">All Editorial Tiers</option>
        <option value="REPLACE">REPLACE (&lt;70 / Auto-Fail)</option>
        <option value="IMPROVE">IMPROVE (70–79)</option>
        <option value="PREMIUM">PREMIUM (80–89)</option>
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
      <a class="btn-outline" href="./batch2_visual_editorial_review.html">← Batch 2 Board</a>
      <a class="btn-outline" href="./batch3_scoring_register.csv" download="serbia_phase1b_batch3_scoring_register.csv">Download Batch 3 CSV</a>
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
  const decisions = JSON.parse(localStorage.getItem('idemo_phase1b_batch3_decisions') || '{}');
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
    localStorage.setItem('idemo_phase1b_batch3_decisions', JSON.stringify(decisions));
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
    const payload = { phase: 'IDEMO Serbia Phase 1B — Batch 3', exportedAt: new Date().toISOString(), decisions };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'idemo_serbia_phase1b_batch3_creator_decisions.json';
    a.click();
  }
  syncButtons();
</script>
</body>
</html>`;

  fs.writeFileSync(path.join(OUT_DIR, 'batch3_visual_editorial_review.html'), html, 'utf8');

  console.log('Batch 3 deliverables generated cleanly:');
  console.log(' - batch3_editorial_results.json:', evaluations.length, 'assignments /', manifest.uniqueAssets, 'unique assets');
  console.log(' - batch3_scoring_register.csv:', csvRows.length - 1, 'rows');
  console.log(' - batch3_visual_editorial_review.html:', (Buffer.byteLength(html) / 1024).toFixed(1), 'KB');
  console.log('Summary:', JSON.stringify(jsonOutput.totals, null, 2));
}

main();
