/**
 * IDEMO SERBIA — PHASE 1B (BATCH 2) EDITORIAL SCORING & VISUAL REVIEW GENERATOR
 *
 * Compiles all visually verified Batch 2 evaluations (82 assignments / 42 unique assets),
 * verified Wikimedia Commons candidates (visually inspected in batch2_candidates_2..3.png + Batch 1 C15),
 * and structured Professional Photography Acquisition Briefs into:
 *   1. docs/audits/phase1b/batch2_editorial_results.json
 *   2. docs/audits/phase1b/batch2_scoring_register.csv
 *   3. docs/audits/phase1b/batch2_visual_editorial_review.html
 */

import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'docs/audits/phase1b');

type EditorialTier = 'EXCEPTIONAL' | 'PREMIUM' | 'IMPROVE' | 'REPLACE' | 'VERIFY';
type ReplacementType =
  | 'RETAIN_CURRENT'
  | 'COMMONS_CANDIDATE'
  | 'INTERNAL_UPGRADE_BRIEF'
  | 'ACQUISITION_BRIEF';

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
  isVideo: boolean;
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
  editorialDecision: 'RETAIN' | 'UPGRADE' | 'REPLACE' | 'RERECORD_UI' | 'VERIFY';
  priorityRank: number;
  replacement: ReplacementProposal;
}

// Visually verified Wikimedia Commons candidates (to be self-hosted into IDEMO Storage in Phase 1C!)
const COMMONS = {
  DJERDAP_KAZAN: {
    fileTitle: 'File:Djerdap (Iron Gate) gorge.JPG',
    thumbUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/48/Djerdap_%28Iron_Gate%29_gorge.JPG/960px-Djerdap_%28Iron_Gate%29_gorge.JPG',
    fullUrl: 'https://upload.wikimedia.org/wikipedia/commons/4/48/Djerdap_%28Iron_Gate%29_gorge.JPG',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Djerdap_(Iron_Gate)_gorge.JPG',
    author: 'Geologicharka',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    dimensions: '4608×3072 (3:2)',
  },
  TESLA_COIL_ARC: {
    fileTitle: 'File:Belgrade (48820181342).jpg',
    thumbUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/88/Belgrade_%2848820181342%29.jpg/960px-Belgrade_%2848820181342%29.jpg',
    fullUrl: 'https://upload.wikimedia.org/wikipedia/commons/8/88/Belgrade_%2848820181342%29.jpg',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Belgrade_(48820181342).jpg',
    author: 'Rico van Manen',
    license: 'CC BY 2.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/2.0',
    dimensions: '6000×4000 (3:2)',
  },
  PALATA_SRBIJA_WIDE: {
    fileTitle: 'File:Beograd - Palata Srbija (43452950110).jpg',
    thumbUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/aa/Beograd_-_Palata_Srbija_%2843452950110%29.jpg/960px-Beograd_-_Palata_Srbija_%2843452950110%29.jpg',
    fullUrl: 'https://upload.wikimedia.org/wikipedia/commons/a/aa/Beograd_-_Palata_Srbija_%2843452950110%29.jpg',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Beograd_-_Palata_Srbija_(43452950110).jpg',
    author: 'Fred Romero',
    license: 'CC BY 2.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/2.0',
    dimensions: '5184×3456 (3:2)',
  },
  PALATA_SRBIJA_COLONNADE: {
    fileTitle: 'File:Beograd - Palata Srbija (45267245181).jpg',
    thumbUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/32/Beograd_-_Palata_Srbija_%2845267245181%29.jpg/960px-Beograd_-_Palata_Srbija_%2845267245181%29.jpg',
    fullUrl: 'https://upload.wikimedia.org/wikipedia/commons/3/32/Beograd_-_Palata_Srbija_%2845267245181%29.jpg',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Beograd_-_Palata_Srbija_(45267245181).jpg',
    author: 'Fred Romero',
    license: 'CC BY 2.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/2.0',
    dimensions: '5184×3456 (3:2)',
  },
  VIMINACIUM_AMPHI: {
    fileTitle: 'File:Arheološko nalazište Viminacijum 5.jpg',
    thumbUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/06/Arheolo%C5%A1ko_nalazi%C5%A1te_Viminacijum_5.jpg/960px-Arheolo%C5%A1ko_nalazi%C5%A1te_Viminacijum_5.jpg',
    fullUrl: 'https://upload.wikimedia.org/wikipedia/commons/0/06/Arheolo%C5%A1ko_nalazi%C5%A1te_Viminacijum_5.jpg',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Arheolo%C5%A1ko_nalazi%C5%A1te_Viminacijum_5.jpg',
    author: 'Karolina Đukić',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    dimensions: '4624×3468 (4:3)',
  },
  GRADAC_EMERALD: {
    fileTitle: 'File:Reka Gradac Valjevo - panoramio.jpg',
    thumbUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/39/Reka_Gradac_Valjevo_-_panoramio.jpg/960px-Reka_Gradac_Valjevo_-_panoramio.jpg',
    fullUrl: 'https://upload.wikimedia.org/wikipedia/commons/3/39/Reka_Gradac_Valjevo_-_panoramio.jpg',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Reka_Gradac_Valjevo_-_panoramio.jpg',
    author: 'Nenad Sakovic',
    license: 'CC BY-SA 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    dimensions: '2816×1960 (1.44:1)',
  },
};

function evaluate(
  item: { id: string; title: string; surface: string; category: string; bucket: string },
  group: { tileIndex: number; filename: string; resolvedUrl: string; isVideo: boolean; width: number; height: number }
): EvaluatedAssignment {
  const ar = group.height ? (group.width / group.height).toFixed(2) : '0.00';
  const dims = `${group.width}×${group.height}`;
  const base = {
    ...item,
    tileIndex: group.tileIndex,
    filename: group.filename,
    resolvedUrl: group.resolvedUrl,
    isVideo: Boolean(group.isVideo),
    dimensions: dims,
    aspectRatio: ar,
  };

  const b = (
    acc: number,
    comp: number,
    emo: number,
    brand: number,
    mob: number,
    tier: EditorialTier,
    decision: EvaluatedAssignment['editorialDecision'],
    priorityRank: number,
    critique: string,
    replacement: ReplacementProposal
  ): EvaluatedAssignment => ({
    ...base,
    scoreAccuracy: acc,
    scoreComposition: comp,
    scoreEmotion: emo,
    scoreBrand: brand,
    scoreMobile: mob,
    totalScore: acc + comp + emo + brand + mob,
    tier,
    editorialDecision: decision,
    priorityRank,
    visualCritique: critique,
    replacement,
  });

  // 1. MADE IN SERBIA (#01-#03)
  if (item.id === 'mis-homolje-honey') {
    return b(29, 23, 18, 14, 8, 'EXCEPTIONAL', 'RETAIN', 99,
      'Benchmark Quality (92/100): Natural golden window backlighting through amber jar of mountain honey & raw comb on rustic timber sill with Homolje pasture bokeh.',
      { type: 'RETAIN_CURRENT', label: 'Retain as IDEMO Gastronomy Benchmark', sourceTier: 'Priority 1: Existing Approved Benchmark Asset', projectedScore: 92, rationale: 'Matches Relais & Châteaux editorial warmth and tactile authenticity.' }
    );
  }
  if (item.id === 'mis-karlovci-bermet') {
    return b(29, 22, 18, 14, 8, 'EXCEPTIONAL', 'RETAIN', 99,
      'Benchmark Quality (91/100): Atmospheric arched brick cellar, ruby Karlovci bermet glass on weathered oak barrel with fresh black grapes. Zero artificial HDR.',
      { type: 'RETAIN_CURRENT', label: 'Retain as IDEMO Wine Benchmark', sourceTier: 'Priority 1: Existing Approved Benchmark Asset', projectedScore: 91, rationale: 'Sets the exact understated cellar lighting standard for Serbian wine curation.' }
    );
  }
  if (item.id === 'mis-pirot-kilim') {
    return b(30, 23, 18, 14, 8, 'EXCEPTIONAL', 'RETAIN', 99,
      'Benchmark Quality (93/100): Extraordinary natural-light documentary portrait of a Pirot master weaver seated at an upright timber loom. Pure National Geographic Traveller / Monocle prestige.',
      { type: 'RETAIN_CURRENT', label: 'Retain as IDEMO Heritage Craft Benchmark', sourceTier: 'Priority 1: Existing Approved Benchmark Asset', projectedScore: 93, rationale: 'Gold-standard craft photography. Keep intact as the benchmark for all Serbian artisan workshops.' }
    );
  }

  // 2. ONBOARDING MEDIA (#04-#09)
  if (item.id === 'ONBOARDING-VIDEO-03') {
    return b(12, 16, 12, 10, 8, 'REPLACE', 'RERECORD_UI', 1,
      'CRITICAL UI GOVERNANCE DEFECT (58/100): Video frame visibly renders an unpacked raw inquiry bracket string ("[Guest: Traveler | Party of 2 | Lang: English | Start: 2026-12-16 10:00 ... | ORB Budget: €325]") — violating Principle 41 Stage 1 right inside first-time visitor onboarding!',
      {
        type: 'INTERNAL_UPGRADE_BRIEF',
        label: 'Re-record Onboarding Video 03 from Current Cleaned Partner Handshake UI',
        sourceTier: 'Priority 1: Internal IDEMO Product Capture (512×988 / 1080×1920 Portrait)',
        projectedScore: 90,
        rationale: 'First-time travelers must see the clean, unpacked 4-stage Concierge & Partner Passport handshake UI, never raw serialized bracket text.',
        briefDetails: 'Capture a clean 6–8s vertical walkthrough of the current Stage 1–4 Partner Passport flow showing clean structured itinerary cards (no raw [Guest: ...] strings) and export matched MP4 + poster WebP.',
      }
    );
  }
  if (item.bucket === 'ONBOARDING_MEDIA') {
    const isDiscoverVid = item.id === 'ONBOARDING-VIDEO-01';
    return b(
      25, 20, 15, 13, 8, 'PREMIUM', 'RETAIN', 8,
      isDiscoverVid
        ? 'Clean branded Swiss-army concierge product animation ("All you need - in one place" with IDEMO emblem) transitioning into Mood Orbit UI (81/100).'
        : 'Crisp, legible portrait UI walkthrough poster/video (512×988) matching IDEMO ivory palette and oxblood CTAs cleanly (81/100).',
      {
        type: 'RETAIN_CURRENT',
        label: 'Retain (Optional Higher-DPI 1080p Refresh in Future Polish)',
        sourceTier: 'Priority 1: Verified Internal Product Media',
        projectedScore: 81,
        rationale: 'Accurate, on-brand product communication with zero visual defects.',
      }
    );
  }

  // 3. TILE-SPECIFIC & CONTEXT-SPECIFIC EVALUATIONS (#10-#42)
  switch (group.tileIndex) {
    case 10: // gradac_river_canyon.jpg -> 108, WW-01, EC-009 (Hero)
      return b(
        8, 16, 12, 12, 8, 'REPLACE', 'REPLACE', 1,
        'CRITICAL SUBJECT DEFECT (56/100): Authentic photograph, BUT THERE IS NO RIVER VISIBLE IN THE FRAME — only two bare autumn trees silhouetted against plain sky. Fails "Clear River Escape", "Gradac Fly-Fishing", and "Wild Waters" Hero.',
        item.id === 'WW-01'
          ? {
              type: 'ACQUISITION_BRIEF',
              label: 'Acquisition Brief — Gradac Fly-Fishing Angler on Clear Emerald Stream',
              sourceTier: 'Priority 2/3: Gradac Ecological Society (EKOD Gradac) / TO Valjevo',
              projectedScore: 89,
              rationale: 'Draft WW-01 specifically highlights fly-fishing conservation; requires a distinct tranquil emerald river + angler photograph separate from Rec 108.',
              briefDetails: 'Source editorial morning-light photograph (min 1800×1200) of crystal-clear limestone Gradac river pool with forested canyon banks and discreet fly-fisher.',
            }
          : {
              type: 'COMMONS_CANDIDATE',
              label: 'Replace with Authentic Emerald Gradac River Canyon Reflection (Self-Host in Phase 1C)',
              ...COMMONS.GRADAC_EMERALD,
              projectedScore: 82,
              sourceTier: 'Priority 5: Wikimedia Commons (Verified CC BY-SA 3.0 — Self-Host Required)',
              rationale: 'Unmistakable emerald waters of the Gradac River reflecting forested canyon cliffs — restores immediate river identity for Rec 108 and EC-009 Wild Waters.',
            }
      );

    case 11: // zagajicka_hills.jpg -> 112, FT-03, EC-010 Gallery #1
      if (item.id === 'FT-03') {
        return b(
          10, 18, 14, 13, 8, 'REPLACE', 'REPLACE', 2,
          'CONTEXT MISMATCH (63/100): Shows open treeless steppe hills of Zagajička Brda rather than Deliblato Sands Red Deer Reserve & Banat Forestry canopy.',
          {
            type: 'ACQUISITION_BRIEF',
            label: 'Acquisition Brief — Deliblato Sands Forest & Red Deer Reserve (Banat)',
            sourceTier: 'Priority 3: JP Vojvodinašume / Special Nature Reserve Deliblato Sands',
            projectedScore: 88,
            rationale: 'Unpublished heritage draft FT-03 deserves dedicated pine-acacia dune forest / red deer sanctuary photography before publication.',
            briefDetails: 'Source authentic golden-hour photograph (min 1800×1200) from JP Vojvodinašume depicting Deliblato Sands wooded dunes or Banat forestry reserve.',
          }
        );
      }
      return b(
        26, 17, 13, 11, 7, 'IMPROVE', 'UPGRADE', 5,
        'Authentic 4032×3024 real photograph of Zagajička Hills, but flat midday harsh light and airplane contrails limit emotional pull (74/100).',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Golden-Hour Upgrade Brief — Sculpted Emerald Zagajička Hills Ridges',
          sourceTier: 'Priority 3: TO Vojvodina / Serbian Landscape Photographer',
          projectedScore: 90,
          rationale: 'Zagajička Brda looks breathtaking in low golden-hour side light across emerald spring grass; current dry-season midday shot under-sells it.',
          briefDetails: 'Acquire golden-hour spring/early-summer landscape photo (min 2000×1333) emphasizing sculpted rolling loess hills and dramatic shadows.',
        }
      );

    case 12: // st_peters_church_old_ras.webp -> 122, EC-006 Hero
      return b(
        28, 22, 18, 12, 8, 'PREMIUM', 'RETAIN', 9,
        'Outstanding real 1920×1204 atmospheric photograph: 9th-century St. Peter’s Church rising above weathered stone tombstones under silver highland clouds (88/100 — pure National Geographic Traveller).',
        {
          type: 'RETAIN_CURRENT',
          label: 'Retain — Verified Authentic Premium Heritage Photograph',
          sourceTier: 'Priority 1: Existing Premium Real Photograph',
          projectedScore: 88,
          rationale: 'Authentic, atmospheric, deeply evocative of medieval Serbia. Retain on 122 and EC-006 Sacred Serbia Hero.',
        }
      );

    case 13: // felix_romuliana_ruins -> 16, PKG-007, EC-004 Hero
      return b(
        25, 20, 16, 12, 8, 'PREMIUM', 'VERIFY', 6,
        'Strong aerial architectural composition showing Felix Romuliana’s octagonal fortified towers and exposed Roman floor mosaic (81/100). Verify real-photo provenance vs subtle AI sharpening.',
        {
          type: 'RETAIN_CURRENT',
          label: 'Retain (Verify Original Photo Provenance; Legitimate Reuse Across 16 & EC-004)',
          sourceTier: 'Priority 1: Strong Existing Asset — Provenance Verification',
          projectedScore: 81,
          rationale: 'Accurately represents UNESCO Gamzigrad / Felix Romuliana with crisp imperial scale.',
        }
      );

    case 14: // fruska_gora_monastery_vineyard -> 162, 21, 128, FT-02, EC-006 Gallery #2
      if (item.id === 'FT-02') {
        return b(
          0, 18, 14, 11, 8, 'REPLACE', 'REPLACE', 1,
          'CRITICAL FAIL (0/30): Displays hilly Fruška Gora vineyards & monastery instead of Morović & Bosut ancient lowland Slavonian oak river forests!',
          {
            type: 'ACQUISITION_BRIEF',
            label: 'Acquisition Brief — Morović & Bosut Ancient Slavonian Oak Forest',
            sourceTier: 'Priority 3: JP Vojvodinašume (Sremska Mitrovica Forestry) / TO Šid',
            projectedScore: 88,
            rationale: 'Unpublished draft FT-02 must depict the flat centuries-old Bosut oak woodlands and river mist—not hillside vineyards.',
            briefDetails: 'Acquire misty morning woodland photo (min 1800×1200) of towering ancient oak trunks along the quiet Bosut/Studva forest streams in Srem.',
          }
        );
      }
      if (item.id === '162') {
        return b(
          0, 18, 14, 11, 8, 'REPLACE', 'REPLACE', 2,
          'CRITICAL FAIL (0/30): Generic distant Fruška Gora monastery aerial does not show Vrdnička Kula Ethno Village wooden bungalows or Vrdnik medieval tower (5-way overuse cluster).',
          {
            type: 'ACQUISITION_BRIEF',
            label: 'Official Partner Photography — Etno Naselje Vrdnička Kula',
            sourceTier: 'Priority 2: Partner-Supplied (Etno Kompleks Vrdnička Kula / Fruške Terme)',
            projectedScore: 88,
            rationale: 'Named ethno resort partner should display its actual timber bungalows nestled in Fruška Gora forest.',
            briefDetails: 'Request 1–2 licensed horizontal editorial photos directly from Vrdnička Kula management showing wooden chalets, forest terrace, or Vrdnik tower.',
          }
        );
      }
      return b(
        22, 18, 14, 12, 8, 'IMPROVE', 'UPGRADE', 5,
        'Pleasant lush green aerial over Fruška Gora vineyards & monastery, but overused across 5 entries and shows mild AI foliage uniformity (74/100).',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Decouple Cluster — Dedicated Real Monastery Photo for 128 vs Scenic Ridge for 21',
          sourceTier: 'Priority 3: TO Vojvodina / Fruška Gora National Park',
          projectedScore: 87,
          rationale: 'Separating Fruška Gora National Park (21) from a close-up architectural portrait of Krušedol/Novo Hopovo Monastery (128) removes cluster fatigue.',
          briefDetails: 'Acquire distinct golden-hour photographs: (a) forested Fruška Gora ridges for 21; (b) architectural facade of Krušedol or Novo Hopovo monastery for 128 & EC-006 Gallery.',
        }
      );

    case 15: // viminacium_archaeology -> 17, 127, EC-004 Gallery #1
      return b(
        18, 6, 6, 6, 8, 'REPLACE', 'REPLACE', 1,
        'CRITICAL PRESENTATION FAIL (44/100): Ugly 4×4 16-photo grid collage with unreadable postage-stamp thumbnails and printed "VIMINACIUM" corner label. Destroys IDEMO luxury editorial standard!',
        item.id === '127'
          ? {
              type: 'ACQUISITION_BRIEF',
              label: 'Acquisition Brief — Danube Roman Limes Frontier (Golubac / Trajan’s Plaque / Diana)',
              sourceTier: 'Priority 3: TOS Roman Emperors Route / Đerdap NP',
              projectedScore: 89,
              rationale: 'Rec 127 is a multi-site Danube Roman Frontier journey and should have its own dramatic Roman frontier vista rather than sharing Viminacium.',
              briefDetails: 'Source editorial photograph (min 1800×1200) of Trajan’s Plaque (Tabula Traiana) or Diana Roman fortress overlooking the Danube.',
            }
          : {
              type: 'COMMONS_CANDIDATE',
              label: 'Replace 16-Tile Collage with Clean Viminacium Roman Amphitheatre Photo (Self-Host)',
              ...COMMONS.VIMINACIUM_AMPHI,
              projectedScore: 80,
              sourceTier: 'Priority 5: Wikimedia Commons (Verified CC BY-SA 4.0 — Self-Host Required)',
              rationale: 'Clean, single-frame authentic 4624×3468 photograph of the reconstructed Viminacium Roman Amphitheatre and stone foundations—instantly eliminates the 16-photo collage defect.',
            }
      );

    case 16: // djerdap_gorge_danube -> 18, 117, EC-009 Gallery #2
      return b(
        12, 20, 17, 11, 8, 'REPLACE', 'REPLACE', 1,
        'GEOGRAPHIC AI COMPOSITE (68/100): Visually dramatic, BUT fabricates Golubac Fortress perched inside the steep Kazan Iron Gates cliffs—a geographic impossibility!',
        {
          type: 'COMMONS_CANDIDATE',
          label: 'Replace with Authentic Veliki Kazan (Đerdap Gorge) Golden-Hour Panorama (Self-Host)',
          ...COMMONS.DJERDAP_KAZAN,
          projectedScore: 88,
          sourceTier: 'Priority 5: Wikimedia Commons (Verified CC BY-SA 4.0 — Self-Host Required)',
          rationale: 'Breathtaking 4608×3072 authentic photograph from the Serbian cliffs overlooking the real Iron Gates Kazan narrows in golden light. Pure National Geographic Traveller.',
        }
      );

    case 17: // silosi_belgrade_industrial_night -> 23, EC-001 G1, EC-002 G1, EC-005 G1
      if (item.id.startsWith('EC-001') || item.id.startsWith('EC-002')) {
        return b(
          0, 15, 13, 9, 8, 'REPLACE', 'REPLACE', 1,
          'CRITICAL FAIL (0/30): Neon cyan/magenta riverside nightclub projection at Silosi Belgrade has ZERO historical or thematic connection to 20th-Century Diplomacy or the Non-Aligned Movement!',
          {
            type: 'COMMONS_CANDIDATE',
            label: 'Replace with Authentic Palace of Serbia (Palata Srbija) Modernist Colonnade (Self-Host)',
            ...COMMONS.PALATA_SRBIJA_COLONNADE,
            projectedScore: 83,
            sourceTier: 'Priority 5: Wikimedia Commons (Verified CC BY 2.0 — Self-Host Required)',
            rationale: 'Palata Srbija was literally built to host Yugoslavia’s federal diplomacy and the 1961 First Summit of the Non-Aligned Movement. Crisp 5184×3456 architectural photography by Fred Romero.',
          }
        );
      }
      return b(
        18, 15, 14, 11, 8, 'REPLACE', 'REPLACE', 2,
        'BRAND CLASH (66/100): Oversaturated neon cyan/purple AI club projection with glowing "SILOSI BELGRADE / KULTURA HUB" text. Clashes with IDEMO understated Monocle aesthetic.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Official Partner Photo — Silosi Belgrade Golden-Hour Danube Cultural Hub',
          sourceTier: 'Priority 2: Gaia Pokret / Silosi Belgrade Press Kit',
          projectedScore: 89,
          rationale: 'Real warm golden-hour riverfront architecture & open-air art/jazz gathering at Silosi looks vastly more sophisticated than synthetic neon club HDR.',
          briefDetails: 'Request licensed warm sunset architectural photograph (min 1800×1200) from Silosi Belgrade showing the iconic concrete cylinders beside the Danube.',
        }
      );

    case 18: // rajacke_pimnice_village -> 25, 132, EC-008 Gallery #2
      return b(
        24, 19, 16, 11, 8, 'IMPROVE', 'VERIFY', 5,
        'Warm golden-hour stone wine cellars with traditional local atmosphere (78/100). Slight AI painterly texture on cobbles/figures; verify provenance and give Rec 132 (Dusk) a distinct lantern-lit cellar tasting shot.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Verify Provenance + Acquire Candlelit Cellar Tasting Shot for Rec 132 (Dusk)',
          sourceTier: 'Priority 2/3: Rajac Winemakers / TOS Gastronomy Archive',
          projectedScore: 89,
          rationale: 'Separates the daylight stone-village exterior (25) from an atmospheric twilight wine-tasting experience inside the cellars (132).',
          briefDetails: 'Acquire genuine warm dusk photograph of Rajačke Pimnice stone lane or candlelit barrel tasting in Negotin Krajina.',
        }
      );

    case 19: // rtanj_mountain_sokobanja -> 28, EC-007 Gallery #1
      return b(
        25, 20, 16, 11, 8, 'PREMIUM', 'VERIFY', 6,
        'Recognizable pyramidal peak of Rtanj rising through morning mist above wildflower slopes (80/100). Verify real photograph vs light AI smoothing.',
        {
          type: 'RETAIN_CURRENT',
          label: 'Retain (Verify Real-Photo Provenance)',
          sourceTier: 'Priority 1: Strong Existing Asset — Provenance Verification',
          projectedScore: 80,
          rationale: 'Accurately evokes Rtanj’s dramatic silhouette and botanical mountain heritage.',
        }
      );

    case 20: // beehive_air_therapy -> 53, EC-007 Gallery #2
      return b(
        18, 13, 12, 11, 8, 'REPLACE', 'REPLACE', 2,
        'AI TEXT & STOCK DEFECT (62/100): Displays garbled synthetic Cyrillic wooden signage ("АПИТЕРАПИЈА СРПСКЕ МИШКЕ") and cartoonish bright-blue plastic hoses — feels cheap/AI-generated.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Acquisition Brief — Authentic Timber Apiary House in Serbian Meadow',
          sourceTier: 'Priority 2: Curated Serbian Apitherapy Partner (e.g. Kamenovo / Homolje)',
          projectedScore: 88,
          rationale: 'Natural weathered wood apiary chambers set in wildflower meadows convey serene Aman-style wellness when photographed authentically.',
          briefDetails: 'Request clean natural-light photograph (min 1600×1200) of an authentic timber api-chamber with beeswax/honey detail—no text signs or posed stock models.',
        }
      );

    case 21: // saint_sava_temple_interior -> 54, EC-003 Hero
      if (item.id.startsWith('EC-003')) {
        return b(
          21, 20, 15, 12, 8, 'IMPROVE', 'UPGRADE', 4,
          'Majestic golden mosaic dome of Saint Sava Temple (76/100 for collection): visually grand, though an exclusively Orthodox interior only illustrates one of "Serbia of Three Faiths".',
          {
            type: 'ACQUISITION_BRIEF',
            label: 'Editorial Upgrade — Architectural Dialogue Representing Three Faiths',
            sourceTier: 'Priority 3: TOS Cultural Heritage Archive (Subotica Synagogue / Bajrakli Mosque / Studenica)',
            projectedScore: 89,
            rationale: 'Pair Saint Sava interior with Subotica Synagogue Art Nouveau dome (replacing the Palić villa currently in EC-003 Gallery #1!) and Novi Pazar Ottoman/Orthodox skyline.',
            briefDetails: 'Keep Saint Sava for Rec 54; curate a multi-faith visual triptych across EC-003 Hero & Gallery (St. Sava + Subotica Synagogue + Altun-Alem Mosque).',
          }
        );
      }
      return b(
        26, 21, 16, 11, 8, 'PREMIUM', 'VERIFY', 6,
        'Breathtaking symmetrical golden mosaic vault of Saint Sava Temple with crisp human scale below (82/100). Verify original photographic provenance.',
        {
          type: 'RETAIN_CURRENT',
          label: 'Retain for Rec 54 (Verify Real-Photo Provenance)',
          sourceTier: 'Priority 1: Strong Existing Asset — Provenance Verification',
          projectedScore: 82,
          rationale: 'Communicates the monumental scale and golden warmth of Belgrade’s iconic temple.',
        }
      );

    case 22: // pirot_kilim_weaving_craft -> 67, PKG-006, G-02, EC-008 Gallery #1
      return b(
        26, 21, 16, 12, 8, 'PREMIUM', 'VERIFY', 7,
        'Strong tactile close-up of artisan hands weaving authentic geometric Pirot kilim patterns on a vertical timber loom (83/100). Note Made in Serbia #03 (pirot_kilim_loom.jpg, 93/100) is an even richer benchmark option if decoupling the 4-card cluster.',
        {
          type: 'RETAIN_CURRENT',
          label: 'Retain (Verify Provenance; Optionally Cross-Use Benchmark #03 to Decouple Cluster)',
          sourceTier: 'Priority 1: Existing Strong Asset / Benchmark #03 Available',
          projectedScore: 85,
          rationale: 'Authentic craft representation; decoupling PKG-006 with a Stara Planina wilderness shot will reduce 4-way repetition.',
        }
      );

    case 23: // bitef_theatre_belgrade_modern -> 68, 130, EC-001 Hero, EC-002 Hero
      if (item.id === '68') {
        return b(
          24, 19, 15, 12, 8, 'IMPROVE', 'VERIFY', 5,
          'Accurate evening facade of Bitef Theatre in Belgrade with warm street life (78/100). Slight AI lettering smoothness on "BITEF TEATAR" sign; verify provenance.',
          {
            type: 'ACQUISITION_BRIEF',
            label: 'Verify Provenance or Request Official Bitef Theatre Dusk Press Photo',
            sourceTier: 'Priority 2: Bitef Theatre Official Press Office',
            projectedScore: 87,
            rationale: 'Accurate ONLY for Rec 68 (Bitef Theatre); MUST be removed from EC-001, EC-002, and Rec 130.',
            briefDetails: 'Keep temporarily on 68 while confirming provenance or swapping for an official crisp dusk photo from Bitef Theatre.',
          }
        );
      }
      return b(
        0, 18, 14, 11, 8, 'REPLACE', 'REPLACE', 1,
        'CRITICAL FAIL (0/30): Displays Bitef Theatre (a 1940s neo-Romanesque church) for Yugoslav Modernist Architecture (130), Global Diplomacy (EC-001), and Non-Aligned Movement (EC-002) — wrong architecture + duplicate collection heroes!',
        item.id === '130'
          ? {
              type: 'COMMONS_CANDIDATE',
              label: 'Replace with Authentic Palace of Serbia Modernist Colonnade (Self-Host)',
              ...COMMONS.PALATA_SRBIJA_COLONNADE,
              projectedScore: 83,
              sourceTier: 'Priority 5: Wikimedia Commons (Verified CC BY 2.0 — Self-Host Required)',
              rationale: 'Iconic Yugoslav mid-century modernist landmark in New Belgrade photographed cleanly by architectural photographer Fred Romero (5184×3456).',
            }
          : item.id === 'EC-001 (Hero)'
          ? {
              type: 'COMMONS_CANDIDATE',
              label: 'Replace with Authentic Palace of Serbia (Palata Srbija) Architectural Facade (Self-Host)',
              ...COMMONS.PALATA_SRBIJA_WIDE,
              projectedScore: 85,
              sourceTier: 'Priority 5: Wikimedia Commons (Verified CC BY 2.0 — Self-Host Required)',
              rationale: 'Palata Srbija (Belgrade) is the quintessential architectural emblem of Serbia’s 20th-century international diplomacy. Clean Monocle architectural framing (5184×3456).',
            }
          : {
              type: 'ACQUISITION_BRIEF',
              label: 'Acquisition Brief — Distinct Hero for Non-Aligned Movement (EC-002: Museum of Yugoslavia / 1961 Summit)',
              sourceTier: 'Priority 2/3: Museum of Yugoslavia Official Archive / TO Belgrade',
              projectedScore: 90,
              rationale: 'Eliminates the EC-001 / EC-002 duplicate hero bug by pairing Palata Srbija (EC-001) with Museum of Yugoslavia / Sava Centar ceremonial hall (EC-002).',
              briefDetails: 'Request licensed press image (min 1800×1200) from Museum of Yugoslavia (Muzej Jugoslavije) showing the modernist pavilion or Non-Aligned diplomatic salon.',
            }
      );

    case 24: // fruska_gora_herbal_pharmacy -> 73, EC-007 Hero
      return b(
        22, 18, 15, 13, 8, 'IMPROVE', 'VERIFY', 5,
        'Warm monastic herbal apothecary mood (76/100) — fits Fruška Gora & Wild Herbs collection emotionally, though faces & jar labels show subtle AI generation softness.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Editorial Upgrade — Real Fruška Gora Botanical / Monastic Apothecary Still Life',
          sourceTier: 'Priority 2: Partner Herbalist / Monastery Workshop (Fruška Gora)',
          projectedScore: 89,
          rationale: 'Benchmark against Homolje honey (#01): natural daylight over dried linden blossom, glass tincture bottles, and wild herbs feels authentically luxury without AI faces.',
          briefDetails: 'Acquire natural-light still-life photograph (min 1600×1200) of dried Serbian mountain herbs, glass apothecary jars, and linen on weathered timber.',
        }
      );

    case 25: // drina_soft_rafting_river -> 76, 157, WW-03, EC-009 Gallery #1
      if (item.id === '157') {
        return b(
          0, 17, 13, 10, 8, 'REPLACE', 'REPLACE', 1,
          'CRITICAL FAIL (0/30): Displays helmeted whitewater rafters instead of Sunčana Reka Ethno Complex riverside resort & wooden lodges!',
          {
            type: 'ACQUISITION_BRIEF',
            label: 'Official Partner Photo — Sunčana Reka Ethno Complex (Drina Riverbank)',
            sourceTier: 'Priority 2: Sunčana Reka Official Press / Partner Permission',
            projectedScore: 88,
            rationale: 'Named hospitality estate must display its actual timber lodges and tranquil emerald Drina beach/terrace.',
            briefDetails: 'Request 1–2 licensed horizontal editorial photos from Sunčana Reka showing riverside wooden architecture and calm Drina panorama.',
          }
        );
      }
      if (item.id === 'WW-03') {
        return b(
          0, 17, 13, 10, 8, 'REPLACE', 'REPLACE', 1,
          'CRITICAL FAIL (0/30): Displays group tourist rubber raft instead of Drina Huchen (Mladica) solitary angling heritage at Bajina Bašta!',
          {
            type: 'ACQUISITION_BRIEF',
            label: 'Acquisition Brief — Misty Dawn Drina River Angling (Bajina Bašta)',
            sourceTier: 'Priority 3: TO Tara-Drina / Local Drina Angling Guides',
            projectedScore: 89,
            rationale: 'Unpublished draft WW-03 celebrates rare Danube salmon (mladica) angling heritage — demands quiet, misty National Geographic Traveller atmosphere.',
            briefDetails: 'Source serene dawn photograph (min 1800×1200) of emerald Drina mist near Bajina Bašta with traditional wooden river skiff or solitary angler.',
          }
        );
      }
      return b(
        23, 17, 14, 12, 8, 'IMPROVE', 'UPGRADE', 5,
        'Accurate Drina canyon rafting subject (74/100), slightly tourist-brochure framing with bright orange helmets.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Editorial Upgrade — Serene Drina River Float & Cliffside Mist',
          sourceTier: 'Priority 3: TO Tara-Drina / Licensed Adventure Photographer',
          projectedScore: 86,
          rationale: 'A wider, calmer shot emphasizing towering emerald cliffs and tranquil river reflections elevates the Aman/NatGeo tone over generic rafting stock.',
          briefDetails: 'Acquire wide sunlit canyon float photograph on the Drina with natural earth/wood tones.',
        }
      );

    case 26: // zlakusa_pottery_craft -> 8, 142, G-01, EC-008 Hero
      if (item.id === '142') {
        return b(
          21, 19, 15, 12, 8, 'IMPROVE', 'UPGRADE', 5,
          'Strong Zlakusa potter portrait, but duplicated across 4 entries (8, 142, G-01, EC-008 Hero) and does not show the "Slow-Cooked Food" culinary half of Rec 142 (75/100).',
          {
            type: 'ACQUISITION_BRIEF',
            label: 'Decouple Rec 142 — Zlakusa Terracotta Pot Slow-Cooking Over Hearth Embers',
            sourceTier: 'Priority 2: Zlakusa Pottery Village / Terzića Avlija Culinary Host',
            projectedScore: 90,
            rationale: 'Distinguishes Rec 142 (Gastronomy) from Rec 8 & G-01 (Pottery Craft) using warm Relais & Châteaux hearth gastronomy.',
            briefDetails: 'Source warm editorial food photo of traditional Zlakusa hand-built clay pot (lonac) simmering over wood embers.',
          }
        );
      }
      return b(
        26, 21, 16, 12, 8, 'PREMIUM', 'VERIFY', 6,
        'Rich, tactile portrait of a veteran potter hand-building dark calcite-clay vessels in warm workshop daylight (83/100). Verify original documentary photo provenance.',
        {
          type: 'RETAIN_CURRENT',
          label: 'Retain for Zlakusa Craft (8, G-01, EC-008 Hero — Verify Provenance)',
          sourceTier: 'Priority 1: Strong Existing Asset — Provenance Verification',
          projectedScore: 83,
          rationale: 'High emotional resonance and authentic craft storytelling.',
        }
      );

    case 27: // zasavica_reserve -> 5, FT-01
      if (item.id === 'FT-01') {
        return b(
          0, 18, 15, 12, 8, 'REPLACE', 'REPLACE', 1,
          'CRITICAL FAIL (0/30): Displays Zasavica Reserve (Mačva) instead of Karađorđevo Historic Estate & Danube Alluvial Heritage (Bačka)!',
          {
            type: 'ACQUISITION_BRIEF',
            label: 'Acquisition Brief — Karađorđevo Historic Stud Farm & Danube Alluvial Woods',
            sourceTier: 'Priority 3: TO Bačka Palanka / Karađorđevo Estate Press Office',
            projectedScore: 88,
            rationale: 'Unpublished heritage draft FT-01 needs authentic Karađorđevo estate / historic stud farm / alluvial lake photography prior to publication.',
            briefDetails: 'Source licensed editorial photograph (min 1800×1200) of Karađorđevo’s historic equestrian stables, lakeside villa park, or Danube floodplain oaks.',
          }
        );
      }
      return b(
        24, 19, 15, 12, 8, 'IMPROVE', 'VERIFY', 5,
        'Peaceful sunlit wetland pasture of Zasavica with grazing animals and wooden pier (78/100). Verify real-photo provenance.',
        {
          type: 'RETAIN_CURRENT',
          label: 'Retain for Zasavica (5) Only (Verify Provenance; Remove from FT-01)',
          sourceTier: 'Priority 1: Good Existing Asset — Scope to Zasavica Only',
          projectedScore: 78,
          rationale: 'Calm, authentic wetland atmosphere once removed from Karađorđevo (FT-01).',
        }
      );

    case 28: // 10 Rakia Bar Belgrade
      return b(
        22, 19, 16, 13, 8, 'IMPROVE', 'VERIFY', 5,
        'Warm amber upscale spirits bar with glowing oak shelving and Cyrillic "РАКИЈА БАР БЕОГРАД" lettering (78/100). Verify whether genuine venue photo or AI rendering.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Verify Provenance or Request Official Rakia Bar Belgrade Tasting Photo',
          sourceTier: 'Priority 2: Partner Venue (Rakia Bar Belgrade)',
          projectedScore: 87,
          rationale: 'Matches Belgrade upscale hospitality aesthetic; confirm authenticity so named venue displays its real interior.',
          briefDetails: 'If AI-generated, request 1 licensed moody warm-light interior/tasting flight photo from Rakia Bar Belgrade.',
        }
      );

    case 29: // 29 Kalemegdanska Terasa
      return b(
        25, 21, 17, 12, 8, 'PREMIUM', 'VERIFY', 6,
        'Evocative golden sunset dining overlooking the Sava-Danube confluence framed by Kalemegdan fortress stone battlements (83/100 — Condé Nast Traveller dining mood). Verify real restaurant photo.',
        {
          type: 'RETAIN_CURRENT',
          label: 'Retain (Verify Official Kalemegdanska Terasa Provenance)',
          sourceTier: 'Priority 1: Strong Existing Asset — Provenance Verification',
          projectedScore: 83,
          rationale: 'High aspirational travel appeal; confirm real venue permission.',
        }
      );

    case 30: // 31 Drugstore Belgrade
      return b(
        25, 20, 16, 12, 8, 'PREMIUM', 'VERIFY', 6,
        'Authentic brutalist raw-concrete slaughterhouse techno cathedral with restrained architectural beam lighting (81/100 — genuine Monocle/underground Berlin-Belgrade credibility).',
        {
          type: 'RETAIN_CURRENT',
          label: 'Retain (Verify Club Press Provenance)',
          sourceTier: 'Priority 1: Strong Existing Asset — Provenance Verification',
          projectedScore: 81,
          rationale: 'Captures Drugstore’s iconic industrial architecture without tacky club clichés.',
        }
      );

    case 31: // 39 Hype Belgrade
      return b(
        18, 14, 12, 11, 8, 'REPLACE', 'REPLACE', 2,
        'BRAND & AI TEXT CLASH (63/100): Garish neon blue/magenta AI nightclub render with artificial "HYPE BELGRADE / Premium River Club" signs. Conflicts with IDEMO understated luxury.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Official Venue Photo — Hype Belgrade Warm Architectural Nightlife Interior',
          sourceTier: 'Priority 2: Hype Belgrade Management / Press Kit',
          projectedScore: 85,
          rationale: 'Named nightlife venue should use an authentic, refined low-light editorial venue photo rather than AI neon typography.',
          briefDetails: 'Request 1 licensed atmospheric low-light interior photo (no overlaid logos or watermarks) from Hype Belgrade.',
        }
      );

    case 32: // 46, PKG-018 Resava Cave
      return b(
        25, 20, 15, 12, 8, 'PREMIUM', 'VERIFY', 6,
        'Dramatic warm-lit limestone stalactites and clean wooden gallery walkway in Resava Cave (80/100). Verify original photo provenance.',
        {
          type: 'RETAIN_CURRENT',
          label: 'Retain for Resava Cave (Verify Provenance; Optionally Pair PKG-018 w/ Lisine Waterfall)',
          sourceTier: 'Priority 1: Strong Existing Asset — Provenance Verification',
          projectedScore: 80,
          rationale: 'Crisp underground texture and warm restraint; decoupling PKG-018 with Veliki Buk (Lisine) waterfall is an optional future refinement.',
        }
      );

    case 33: // 51 Belgrade Design Districts, 143 Belgrade Through an Architect's Eyes
      if (item.id === '143') {
        return b(
          0, 15, 13, 10, 8, 'REPLACE', 'REPLACE', 1,
          'CRITICAL FAIL (0/30): Crowded neon nightlife courtyard ("CETINJSKA 15 / DRUGSTORE / KST / BREWERY") misrepresents "Belgrade Through an Architect’s Eyes — Focused Design & Modernism Route"!',
          {
            type: 'COMMONS_CANDIDATE',
            label: 'Replace with Authentic Belgrade Modernist Architecture (Palata Srbija — Self-Host)',
            ...COMMONS.PALATA_SRBIJA_WIDE,
            projectedScore: 85,
            sourceTier: 'Priority 5: Wikimedia Commons (Verified CC BY 2.0 — Self-Host Required)',
            rationale: 'Clean, sunlit mid-century modernist geometry of Palata Srbija (or Museum of Contemporary Art Ušće) immediately signals architectural curation rather than bar-hopping.',
          }
        );
      }
      return b(
        20, 16, 14, 14, 8, 'IMPROVE', 'UPGRADE', 4,
        'Captures Cetinjska 15 creative nightlife energy, but cluttered AI signage ("CETINJSKA 15 / DRUGSTORE / KST") and heavy neon feel slightly noisy (72/100).',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Editorial Upgrade — Real Daylight/Dusk Belgrade Design District (Choomich / Dorćol / KC Grad)',
          sourceTier: 'Priority 3: TO Belgrade / Belgrade Design Week / Monocle-style Editorial',
          projectedScore: 87,
          rationale: 'Real independent boutiques, concrete courtyard studios, and warm twilight café terraces convey genuine design prestige.',
          briefDetails: 'Source real architectural street photograph (min 1800×1200) of Dorćol creative district, Silosi/KC Grad, or Choomich Design District.',
        }
      );

    case 34: // 60 Belgrade Waterfront Rooftops
      return b(
        23, 19, 15, 12, 8, 'IMPROVE', 'VERIFY', 5,
        'Sleek twilight terrace overlooking Sava river lights and Kula Belgrade (77/100). Minor AI text artifact ("RESONATE") on glass railing; verify or replace with authentic hotel rooftop shot.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Verify Provenance or Request St. Regis / Mama Shelter / Hilton Rooftop Press Photo',
          sourceTier: 'Priority 2: Curated Belgrade Rooftop Partner Press Kit',
          projectedScore: 89,
          rationale: 'Real twilight photography from a curated Belgrade rooftop terrace removes AI glass text and raises Aman/Condé Nast prestige.',
          briefDetails: 'Request licensed blue-hour river-view terrace photo from a premier Belgrade rooftop partner.',
        }
      );

    case 35: // 64 Avala Tower & Mountain
      return b(
        25, 20, 16, 11, 8, 'PREMIUM', 'VERIFY', 6,
        'Dramatic fiery sunset panorama framing Avala Tower’s modernist spire above forested Šumadija hills (80/100). Verify original photo provenance.',
        {
          type: 'RETAIN_CURRENT',
          label: 'Retain (Verify Original Photo Provenance)',
          sourceTier: 'Priority 1: Strong Existing Asset — Provenance Verification',
          projectedScore: 80,
          rationale: 'Instantly recognizable landmark with strong evening drama.',
        }
      );

    case 36: // 65 EXPO 2027 Belgrade Complex
      return b(
        26, 20, 14, 12, 8, 'PREMIUM', 'RETAIN', 8,
        'Clean 1706×960 official-style architectural masterplan aerial render (80/100) — appropriate and transparent for a future 2027 pavilion complex under construction.',
        {
          type: 'RETAIN_CURRENT',
          label: 'Retain (Confirm Official EXPO 2027 Belgrade Press Credit)',
          sourceTier: 'Priority 3: Official EXPO 2027 Architectural Render',
          projectedScore: 80,
          rationale: 'Legitimate architectural visualization for an upcoming 2027 international exhibition site.',
        }
      );

    case 37: // 69 Serbian National Theatre (Novi Sad)
      return b(
        16, 17, 14, 11, 8, 'REPLACE', 'REPLACE', 2,
        'AI GIBBERISH FACADE TEXT (66/100): Attractive twilight mood, BUT synthetic AI gibberish lettering ("UPP..." garbled above "SRPSKO NARODNO POZORIŠTE") sits prominently across the marble frieze!',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Official Press Photo — Serbian National Theatre (SNP) Novi Sad at Blue Hour',
          sourceTier: 'Priority 2/3: Srpsko Narodno Pozorište Press Office / TO Novi Sad',
          projectedScore: 88,
          rationale: 'Commons candidates were cluttered or off-center (rejected). Official SNP Novi Sad press photography will show clean, real Serbian marble lettering & architectural grandeur.',
          briefDetails: 'Request licensed twilight exterior architectural photo (min 1800×1200) directly from SNP Novi Sad or TO Novi Sad.',
        }
      );

    case 38: // 7 Nikola Tesla Museum
      return b(
        16, 17, 13, 12, 8, 'REPLACE', 'REPLACE', 2,
        'AI GARBLED SIGNAGE (66/100): Blurred synthetic AI facade lettering ("MUSEJ NIKOLE TESLE" doubled across two pediments) and distorted architectural proportions of the 1927 Genčić Villa.',
        {
          type: 'COMMONS_CANDIDATE',
          label: 'Replace with Real Live Tesla Coil Electric Arc Inside Nikola Tesla Museum (Self-Host)',
          ...COMMONS.TESLA_COIL_ARC,
          projectedScore: 87,
          sourceTier: 'Priority 5: Wikimedia Commons (Verified CC BY 2.0 — Self-Host Required)',
          rationale: 'Extraordinary 6000×4000 authentic photograph of a glowing copper Tesla coil firing a vivid electric arc inside the real timber-framed Genčić Villa! Zero AI text, unforgettable emotional pull.',
        }
      );

    case 39: // 71 Belgrade Jazz Festival Venues
      return b(
        22, 18, 16, 11, 8, 'IMPROVE', 'VERIFY', 5,
        'Intimate candlelit jazz quartet atmosphere (75/100) — warm Monocle evening mood, though background neon ("KLUB 22") suggests AI rendering.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Verify Provenance or Request Official Belgrade Jazz Festival / Dom Omladine Press Photo',
          sourceTier: 'Priority 2/3: Belgrade Jazz Festival / Bluz i Pivo / Strogi Centar Press Archive',
          projectedScore: 88,
          rationale: 'Authentic live photography from Belgrade’s storied jazz venues removes artificial club lettering.',
          briefDetails: 'Request 1 licensed warm low-light concert or intimate jazz club photo from Belgrade Jazz Festival press archive.',
        }
      );

    case 40: // 78 Fruška Gora E-Bike Wine Routes, 136 Native Grapes of Fruška Gora
      if (item.id === '136') {
        return b(
          14, 17, 13, 12, 8, 'REPLACE', 'REPLACE', 2,
          'EXPERIENCE MISMATCH (64/100): Helmeted e-bike cyclists on a gravel track misrepresent "Native Grapes of Fruška Gora (Small-Producer Wine Journey)" — an intimate viticulture & tasting experience.',
          {
            type: 'ACQUISITION_BRIEF',
            label: 'Acquisition Brief — Small-Producer Fruška Gora Probus / Grašac Wine Tasting',
            sourceTier: 'Priority 2: Boutique Fruška Gora Winemaker (Imperator / Erdevik / Bikicki / Kovačević)',
            projectedScore: 90,
            rationale: 'Benchmark against Karlovci bermet (#02): sunlit natural wine glasses, native grape clusters, or winemaker pouring in a small cellar conveys Relais & Châteaux gastronomy.',
            briefDetails: 'Request licensed golden-hour vineyard tasting or boutique cellar photograph from a curated Fruška Gora artisan winemaker.',
          }
        );
      }
      return b(
        24, 18, 14, 12, 8, 'IMPROVE', 'VERIFY', 5,
        'Accurate sunlit vineyard e-bike ride on Fruška Gora hills (76/100) — lively and clear, slightly commercial/AI-clean.',
        {
          type: 'RETAIN_CURRENT',
          label: 'Retain for Rec 78 E-Bike Route Only (Remove from Rec 136; Verify Provenance)',
          sourceTier: 'Priority 1: Acceptable Existing Asset — Scope to Rec 78 Only',
          projectedScore: 76,
          rationale: 'Fits the active e-bike wine route well once decoupled from the dedicated wine-tasting journey (136).',
        }
      );

    case 41: // 80 Ada Ciganlija
      return b(
        25, 20, 15, 11, 8, 'IMPROVE', 'VERIFY', 5,
        'Clean sunlit aerial view of Ada Ciganlija’s emerald Sava Lake loop, forested shore, and Ada Bridge in the distance (79/100). Verify original drone photo provenance.',
        {
          type: 'RETAIN_CURRENT',
          label: 'Retain (Verify Original Drone Photo Provenance)',
          sourceTier: 'Priority 1: Strong Existing Asset — Provenance Verification',
          projectedScore: 79,
          rationale: 'Immediately communicates Belgrade’s green open-water island sanctuary.',
        }
      );

    case 42: // 84 Sunset Kayaking Beneath Belgrade Fortress
      return b(
        26, 21, 18, 11, 8, 'PREMIUM', 'VERIFY', 6,
        'Highly evocative twilight silhouette of two kayakers gliding beneath the illuminated Victor Monument & Kalemegdan battlements (84/100 — pure Condé Nast Traveller adventure). Verify real photo provenance.',
        {
          type: 'RETAIN_CURRENT',
          label: 'Retain (Verify Original Photo Provenance)',
          sourceTier: 'Priority 1: Strong Existing Asset — Provenance Verification',
          projectedScore: 84,
          rationale: 'Memorable, emotional, and unmistakably Belgrade.',
        }
      );

    default:
      throw new Error(`Unhandled Batch 2 tileIndex ${group.tileIndex}`);
  }
}

function csvEscape(v: string | number | boolean | undefined): string {
  const s = String(v ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function escapeHtml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function main() {
  const manifest = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'batch2_dedup_manifest.json'), 'utf8'));

  const evaluations: EvaluatedAssignment[] = [];
  for (const grp of manifest.groups) {
    for (const item of grp.items) {
      evaluations.push(evaluate(item, grp));
    }
  }

  evaluations.sort((a, b) => a.priorityRank - b.priorityRank || a.totalScore - b.totalScore || a.id.localeCompare(b.id));

  const tierCounts: Record<string, number> = { EXCEPTIONAL: 0, PREMIUM: 0, IMPROVE: 0, REPLACE: 0, VERIFY: 0 };
  const decisionCounts: Record<string, number> = { RETAIN: 0, UPGRADE: 0, REPLACE: 0, RERECORD_UI: 0, VERIFY: 0 };
  const bucketCounts: Record<string, number> = {};
  let commonsReady = 0;
  let internalBriefs = 0;
  let editorialBriefs = 0;
  let retainOrVerify = 0;

  for (const e of evaluations) {
    tierCounts[e.tier] = (tierCounts[e.tier] || 0) + 1;
    decisionCounts[e.editorialDecision] = (decisionCounts[e.editorialDecision] || 0) + 1;
    bucketCounts[e.bucket] = (bucketCounts[e.bucket] || 0) + 1;
    if (e.replacement.type === 'COMMONS_CANDIDATE') commonsReady++;
    else if (e.replacement.type === 'INTERNAL_UPGRADE_BRIEF') internalBriefs++;
    else if (e.replacement.type === 'ACQUISITION_BRIEF') editorialBriefs++;
    else retainOrVerify++;
  }

  const avgScore = Number((evaluations.reduce((s, e) => s + e.totalScore, 0) / evaluations.length).toFixed(1));

  const jsonOutput = {
    phase: 'Phase 1B — Batch 2',
    generatedAt: new Date().toISOString(),
    scope: 'Serbia (RS) — Remaining Made in Serbia (3), Onboarding Media (6), Editorial Collections & Shared Clusters (17 unique), Heritage Drafts (1 unique + shared), Belgrade & Novi Sad Explore Highlights (15 unique)',
    totals: {
      assignments: evaluations.length,
      uniqueAssetsInspected: manifest.uniqueAssets,
      averageScore: avgScore,
      tierCounts,
      decisionCounts,
      bucketCounts,
      replacementBreakdown: {
        verifiedCommonsReadyToSelfHost: commonsReady,
        internalUiRerecordBriefs: internalBriefs,
        editorialAcquisitionBriefs: editorialBriefs,
        retainOrProvenanceCheck: retainOrVerify,
      },
      batch1EditorialCollectionCrossRefsCount: manifest.batch1EditorialCollectionCrossRefs.length,
    },
    batch1EditorialCollectionCrossRefs: manifest.batch1EditorialCollectionCrossRefs,
    evaluations,
  };

  fs.writeFileSync(path.join(OUT_DIR, 'batch2_editorial_results.json'), JSON.stringify(jsonOutput, null, 2));

  const headers = [
    'Priority_Rank',
    'Item_ID',
    'Title',
    'Bucket',
    'Surface',
    'Category',
    'Current_Filename',
    'Is_Video',
    'Current_Dimensions',
    'Current_Aspect_Ratio',
    'Current_URL',
    'Accuracy_30',
    'Composition_25',
    'Emotion_20',
    'Brand_15',
    'Mobile_10',
    'Total_Score_100',
    'Editorial_Tier',
    'Recommended_Decision',
    'Visual_Critique',
    'Replacement_Type',
    'Replacement_Label',
    'Replacement_Projected_Score',
    'Replacement_Source_Tier',
    'Replacement_Image_URL',
    'Replacement_Source_Page_URL',
    'Replacement_Author',
    'Replacement_License',
    'Replacement_Rationale_And_Brief',
  ];

  const csvRows = [
    headers.join(','),
    ...evaluations.map((e) =>
      [
        e.priorityRank,
        e.id,
        e.title,
        e.bucket,
        e.surface,
        e.category,
        e.filename,
        e.isVideo ? 'YES' : 'NO',
        e.dimensions,
        e.aspectRatio,
        e.resolvedUrl,
        e.scoreAccuracy,
        e.scoreComposition,
        e.scoreEmotion,
        e.scoreBrand,
        e.scoreMobile,
        e.totalScore,
        e.tier,
        e.editorialDecision,
        e.visualCritique,
        e.replacement.type,
        e.replacement.label,
        e.replacement.projectedScore ?? '',
        e.replacement.sourceTier,
        e.replacement.fullUrl ?? '',
        e.replacement.sourcePageUrl ?? '',
        e.replacement.author ?? '',
        e.replacement.license ?? '',
        e.replacement.briefDetails
          ? `${e.replacement.rationale} | BRIEF: ${e.replacement.briefDetails}`
          : e.replacement.rationale,
      ]
        .map(csvEscape)
        .join(',')
    ),
  ];

  fs.writeFileSync(path.join(OUT_DIR, 'batch2_scoring_register.csv'), csvRows.join('\n'), 'utf8');

  const bucketLabels: Record<string, string> = {
    MADE_IN_SERBIA: 'Made in Serbia (3)',
    ONBOARDING_MEDIA: 'Onboarding Media (6)',
    EDITORIAL_COLLECTIONS: 'Editorial Collections & Clusters',
    HERITAGE_DRAFTS: 'Heritage Drafts',
    BELGRADE_NOVI_SAD_EXPLORE: 'Belgrade & Novi Sad Explore',
  };

  const tierColors: Record<EditorialTier, string> = {
    EXCEPTIONAL: 'background:#E6F2EC;color:#14532D;border-color:#A7D7BE;',
    PREMIUM: 'background:#EDF4EC;color:#1F4B2C;border-color:#B7D4B4;',
    IMPROVE: 'background:#FDF4E3;color:#8A5300;border-color:#E9CFA0;',
    VERIFY: 'background:#EDEFF8;color:#283A7A;border-color:#BCC5E6;',
    REPLACE: 'background:#FBE9EB;color:#800020;border-color:#E5B2BC;',
  };

  const cardsHtml = evaluations
    .map((e, idx) => {
      const leftMedia = e.isVideo
        ? `<video src="${escapeHtml(e.resolvedUrl)}" controls muted playsinline preload="metadata" style="width:100%;height:100%;object-fit:contain;background:#111;"></video>`
        : `<img src="${escapeHtml(e.resolvedUrl)}" alt="${escapeHtml(e.title)}" loading="${idx < 6 ? 'eager' : 'lazy'}" />`;

      const rightPanel =
        e.replacement.type === 'COMMONS_CANDIDATE' && e.replacement.thumbUrl
          ? `
            <div class="photo-box">
              <img src="${escapeHtml(e.replacement.thumbUrl)}" alt="${escapeHtml(e.replacement.label)}" loading="lazy" />
              <span class="img-tag tag-good">PROPOSED (SELF-HOST) • ${e.replacement.projectedScore}/100</span>
            </div>
            <div class="meta-box">
              <div class="meta-title">${escapeHtml(e.replacement.label)}</div>
              <div class="meta-sub">${escapeHtml(e.replacement.sourceTier)} · ${escapeHtml(e.replacement.dimensions || '')}</div>
              <p class="meta-text">${escapeHtml(e.replacement.rationale)}</p>
              <div class="license-bar">
                <span><strong>Author:</strong> ${escapeHtml(e.replacement.author || 'Unknown')}</span>
                <span><strong>License:</strong> <a href="${escapeHtml(e.replacement.licenseUrl || '#')}" target="_blank" rel="noopener">${escapeHtml(e.replacement.license || '')}</a></span>
                <a href="${escapeHtml(e.replacement.sourcePageUrl || '#')}" target="_blank" rel="noopener">Wikimedia Source ↗</a>
              </div>
            </div>`
          : e.replacement.type === 'RETAIN_CURRENT'
          ? `
            <div class="brief-panel brief-retain">
              <div class="brief-kicker">✓ EDITORIAL STATUS: RETAIN</div>
              <div class="brief-title">${escapeHtml(e.replacement.label)}</div>
              <div class="meta-sub">${escapeHtml(e.replacement.sourceTier)}</div>
              <p class="meta-text">${escapeHtml(e.replacement.rationale)}</p>
            </div>`
          : `
            <div class="brief-panel ${e.replacement.type === 'INTERNAL_UPGRADE_BRIEF' ? 'brief-clinic' : 'brief-acquire'}">
              <div class="brief-kicker">${
                e.replacement.type === 'INTERNAL_UPGRADE_BRIEF'
                  ? '▶ INTERNAL UI RE-RECORDING BRIEF (PRINCIPLE 41 COMPLIANCE)'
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
              <span class="img-tag tag-curr">CURRENT • ${escapeHtml(e.dimensions)} (${e.aspectRatio}:1)${e.isVideo ? ' • MP4' : ''}</span>
            </div>
            <div class="meta-box">
              <div class="pillars">
                <span>Acc <strong>${e.scoreAccuracy}</strong>/30</span>
                <span>Comp <strong>${e.scoreComposition}</strong>/25</span>
                <span>Emo <strong>${e.scoreEmotion}</strong>/20</span>
                <span>Brand <strong>${e.scoreBrand}</strong>/15</span>
                <span>Mob <strong>${e.scoreMobile}</strong>/10</span>
              </div>
              <div class="filename-line"><code>${escapeHtml(e.filename)}</code> · Batch 2 Tile #${String(e.tileIndex).padStart(2, '0')}</div>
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
<title>IDEMO Serbia — Phase 1B (Batch 2) Visual Editorial Review</title>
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
  .brief-clinic { background:#FDF6F6; border-color:#E8C5CC; }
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
    <div class="kicker">IDEMO SERBIA • PHASE 1B — BATCH 2 EDITORIAL REVIEW BOARD</div>
    <h1>Editorial Collections, Onboarding, Made in Serbia &amp; Belgrade/Novi Sad</h1>
    <p class="lead">
      Actual visual evaluation of 82 visitor-facing Serbia assignments (42 deduplicated unique assets, including all 3 onboarding MP4 videos). Every approved Wikimedia Commons replacement will be self-hosted into IDEMO Supabase Storage in Phase 1C (never hotlinked).
    </p>
    <div class="kpi-strip">
      <div class="kpi"><div class="v">${evaluations.length}</div><div class="l">Batch 2 Assignments (42 Unique)</div></div>
      <div class="kpi danger"><div class="v">${tierCounts.REPLACE}</div><div class="l">Replace (&lt;70 / 0/30 Fail)</div></div>
      <div class="kpi"><div class="v">${tierCounts.IMPROVE}</div><div class="l">Improve (70–79)</div></div>
      <div class="kpi good"><div class="v">${tierCounts.EXCEPTIONAL + tierCounts.PREMIUM}</div><div class="l">Exceptional (${tierCounts.EXCEPTIONAL}) / Premium (${tierCounts.PREMIUM})</div></div>
      <div class="kpi good"><div class="v">${commonsReady}</div><div class="l">Verified Commons Ready</div></div>
      <div class="kpi"><div class="v">${editorialBriefs + internalBriefs}</div><div class="l">Acquisition / UI Briefs</div></div>
    </div>
  </div>
</header>

<div class="toolbar">
  <div class="toolbar-inner">
    <div class="filters">
      <select id="fBucket" onchange="applyFilters()">
        <option value="ALL">All Batch 2 Buckets (${evaluations.length})</option>
        <option value="EDITORIAL_COLLECTIONS">Editorial Collections &amp; Clusters</option>
        <option value="BELGRADE_NOVI_SAD_EXPLORE">Belgrade &amp; Novi Sad Explore</option>
        <option value="ONBOARDING_MEDIA">Onboarding Media (6)</option>
        <option value="MADE_IN_SERBIA">Made in Serbia (3)</option>
        <option value="HERITAGE_DRAFTS">Heritage Drafts</option>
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
        <option value="INTERNAL_UPGRADE_BRIEF">Internal UI Video Re-record</option>
        <option value="RETAIN_CURRENT">Retain / Provenance Check</option>
      </select>
      <input type="search" id="fSearch" placeholder="Filter by ID, title, filename..." oninput="applyFilters()" />
      <span class="count-pill" id="visCount">Showing ${evaluations.length} of ${evaluations.length}</span>
    </div>
    <div class="actions">
      <a class="btn-outline" href="./batch1_visual_editorial_review.html">← Batch 1 Board</a>
      <a class="btn-outline" href="./batch2_scoring_register.csv" download="serbia_phase1b_batch2_scoring_register.csv">Download Batch 2 CSV</a>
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
  const decisions = JSON.parse(localStorage.getItem('idemo_phase1b_batch2_decisions') || '{}');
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
    localStorage.setItem('idemo_phase1b_batch2_decisions', JSON.stringify(decisions));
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
    const payload = { phase: 'IDEMO Serbia Phase 1B — Batch 2', exportedAt: new Date().toISOString(), decisions };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'idemo_serbia_phase1b_batch2_creator_decisions.json';
    a.click();
  }
  syncButtons();
</script>
</body>
</html>`;

  fs.writeFileSync(path.join(OUT_DIR, 'batch2_visual_editorial_review.html'), html, 'utf8');

  // Also compute remaining unique Serbia assets across Phase 1A for exact Batch 3 & 4 planning
  const p1a = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/audits/phase1a/serbia_media_phase1a_data.json'), 'utf8'));
  const b1 = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'batch1_dedup_manifest.json'), 'utf8'));
  const inspectedUrls = new Set([
    ...b1.groups.map((g: any) => g.resolvedUrl),
    ...manifest.groups.map((g: any) => g.resolvedUrl),
  ]);
  const allUrls = new Set(p1a.entries.map((e: any) => e.resolvedUrl));
  const remainingUrls = [...allUrls].filter((u) => !inspectedUrls.has(u));
  const remainingEntries = p1a.entries.filter((e: any) => !inspectedUrls.has(e.resolvedUrl));

  console.log('Batch 2 deliverables generated cleanly:');
  console.log(' - batch2_editorial_results.json:', evaluations.length, 'assignments /', manifest.uniqueAssets, 'unique assets');
  console.log(' - batch2_scoring_register.csv:', csvRows.length - 1, 'rows');
  console.log(' - batch2_visual_editorial_review.html:', (Buffer.byteLength(html) / 1024).toFixed(1), 'KB');
  console.log('Summary:', JSON.stringify(jsonOutput.totals, null, 2));
  console.log(`Cumulative Phase 1B progress: ${inspectedUrls.size}/${allUrls.size} unique RS URLs inspected (${remainingUrls.length} unique URLs / ${remainingEntries.length} assignments remaining for Batches 3 & 4).`);
}

main();
