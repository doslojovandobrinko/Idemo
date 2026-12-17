/**
 * IDEMO SERBIA — PHASE 1B (BATCH 1) EDITORIAL SCORING & VISUAL REVIEW GENERATOR
 *
 * Compiles all visually verified Batch 1 evaluations (57 assignments / 46 unique assets),
 * verified Wikimedia Commons candidates (with exact licenses & attributions),
 * and structured Professional Photography Acquisition Briefs into:
 *   1. docs/audits/phase1b/batch1_editorial_results.json
 *   2. docs/audits/phase1b/batch1_scoring_register.csv
 *   3. docs/audits/phase1b/batch1_visual_editorial_review.html
 */

import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'docs/audits/phase1b');

type EditorialTier = 'EXCEPTIONAL' | 'PREMIUM' | 'IMPROVE' | 'REPLACE' | 'VERIFY';
type ReplacementType =
  | 'RETAIN_CURRENT'
  | 'COMMONS_CANDIDATE'
  | 'OFFICIAL_CLINIC_BRIEF'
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

interface EvaluatedAsset {
  tileIndex: number;
  filename: string;
  resolvedUrl: string;
  width: number;
  height: number;
  visualContentObserved: string;
  isLikelyAiGenerated: boolean;
  provenanceNote: string;
}

interface EvaluatedAssignment {
  id: string;
  title: string;
  surface: string;
  category: string;
  bucket:
    | 'PRIORITY_17'
    | 'REC_106_ROSOMACA'
    | 'MEDICAL_CLINICS'
    | 'WELCOME_HOME'
    | 'SEASONAL'
    | 'BENCHMARK_REF'
    | 'KOVACICA_CROSSCHECK';
  tileIndex: number;
  filename: string;
  resolvedUrl: string;
  dimensions: string;
  aspectRatio: string;
  // 100-Point Scoring Pillars
  scoreAccuracy: number; // /30 (inaccurate or wrong landmark/business = auto 0)
  scoreComposition: number; // /25
  scoreEmotion: number; // /20
  scoreBrand: number; // /15
  scoreMobile: number; // /10
  totalScore: number; // /100
  tier: EditorialTier;
  visualCritique: string;
  editorialDecision: 'RETAIN' | 'UPGRADE' | 'REPLACE' | 'ACQUIRE_OFFICIAL' | 'VERIFY';
  priorityRank: number; // 1 = highest urgency
  replacement: ReplacementProposal;
}

// Verified Wikimedia Commons candidates (visually inspected in batch1_candidates_1..3.png)
const COMMONS = {
  RAM_BEDEMI: {
    fileTitle: 'File:2020 Ram tvrdjava - bedemi 04.jpg',
    thumbUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/64/2020_Ram_tvrdjava_-_bedemi_04.jpg/960px-2020_Ram_tvrdjava_-_bedemi_04.jpg',
    fullUrl: 'https://upload.wikimedia.org/wikipedia/commons/6/64/2020_Ram_tvrdjava_-_bedemi_04.jpg',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:2020_Ram_tvrdjava_-_bedemi_04.jpg',
    author: 'Milica Buha',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    dimensions: '5152×3864 (4:3)',
  },
  ROSOMACA_24: {
    fileTitle: 'File:Dolina Rosomacke reke 24.jpg',
    thumbUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/68/Dolina_Rosomacke_reke_24.jpg/960px-Dolina_Rosomacke_reke_24.jpg',
    fullUrl: 'https://upload.wikimedia.org/wikipedia/commons/6/68/Dolina_Rosomacke_reke_24.jpg',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Dolina_Rosomacke_reke_24.jpg',
    author: 'Geograf208',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    dimensions: '5184×3456 (3:2)',
  },
  RACA_05: {
    fileTitle: 'File:Манастир Рача 05.JPG',
    thumbUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1b/%D0%9C%D0%B0%D0%BD%D0%B0%D1%81%D1%82%D0%B8%D1%80_%D0%A0%D0%B0%D1%87%D0%B0_05.JPG/960px-%D0%9C%D0%B0%D0%BD%D0%B0%D1%81%D1%82%D0%B8%D1%80_%D0%A0%D0%B0%D1%87%D0%B0_05.JPG',
    fullUrl: 'https://upload.wikimedia.org/wikipedia/commons/1/1b/%D0%9C%D0%B0%D0%BD%D0%B0%D1%81%D1%82%D0%B8%D1%80_%D0%A0%D0%B0%D1%87%D0%B0_05.JPG',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:%D0%9C%D0%B0%D0%BD%D0%B0%D1%81%D1%82%D0%B8%D1%80_%D0%A0%D0%B0%D1%87%D0%B0_05.JPG',
    author: 'Јованвб',
    license: 'CC BY-SA 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    dimensions: '3264×2448 (4:3)',
  },
  OPANAK_RADIC: {
    fileTitle: 'File:Top view of Serbian Opanak - Flickr - Ivan Radic.jpg',
    thumbUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/dc/Top_view_of_Serbian_Opanak_-_Flickr_-_Ivan_Radic.jpg/960px-Top_view_of_Serbian_Opanak_-_Flickr_-_Ivan_Radic.jpg',
    fullUrl: 'https://upload.wikimedia.org/wikipedia/commons/d/dc/Top_view_of_Serbian_Opanak_-_Flickr_-_Ivan_Radic.jpg',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Top_view_of_Serbian_Opanak_-_Flickr_-_Ivan_Radic.jpg',
    author: 'Ivan Radic',
    license: 'CC BY 2.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/2.0',
    dimensions: '6000×4000 (3:2)',
  },
  BUKOVO_VINES: {
    fileTitle: 'File:Wiki.Đerdap II Bukovo monastery 1098 07.jpg',
    thumbUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/af/Wiki.%C4%90erdap_II_Bukovo_monastery_1098_07.jpg/960px-Wiki.%C4%90erdap_II_Bukovo_monastery_1098_07.jpg',
    fullUrl: 'https://upload.wikimedia.org/wikipedia/commons/a/af/Wiki.%C4%90erdap_II_Bukovo_monastery_1098_07.jpg',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Wiki.%C4%90erdap_II_Bukovo_monastery_1098_07.jpg',
    author: 'Ванилица',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    dimensions: '4272×2848 (3:2)',
  },
};

function makeClinicBrief(clinicName: string, city: string, specialty: string, currentDefect: string): ReplacementProposal {
  return {
    type: 'OFFICIAL_CLINIC_BRIEF',
    label: `Official Clinic Photography Request — ${clinicName}`,
    sourceTier: 'Priority 2: Partner / Clinic-Supplied (Written Commercial Permission)',
    projectedScore: 90,
    rationale: `Named medical clinics must NEVER display unrelated clinics, hotels, landmarks, salons, or AI-generated renders. Current asset fails factual integrity (${currentDefect}).`,
    briefDetails: `Request 1–2 verified horizontal editorial photographs (min 1600×1200, natural architectural daylight, no text watermarks or stock-photo poses) directly from ${clinicName} (${city}) showing their actual reception lounge, architectural exterior, or clean ${specialty} consultation suite, accompanied by signed IDEMO commercial usage release.`,
  };
}

function scoreEntry(
  manifestItem: {
    id: string;
    title: string;
    surface: string;
    category: string;
    bucket: EvaluatedAssignment['bucket'];
  },
  group: {
    tileIndex: number;
    filename: string;
    resolvedUrl: string;
    width: number;
    height: number;
  }
): EvaluatedAssignment {
  const ar = (group.width / group.height).toFixed(2);
  const dims = `${group.width}×${group.height}`;

  const base = {
    ...manifestItem,
    tileIndex: group.tileIndex,
    filename: group.filename,
    resolvedUrl: group.resolvedUrl,
    dimensions: dims,
    aspectRatio: ar,
  };

  const build = (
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

  switch (manifestItem.id) {
    // ========================
    // BENCHMARKS (NORTH STARS)
    // ========================
    case 'mis-mackat-prsuta':
      return build(
        29, 23, 18, 14, 8, 'EXCEPTIONAL', 'RETAIN', 99,
        'Visual Benchmark: Warm natural side-lighting, authentic carved wooden serving board, tactile smoked ham texture, understated Relais & Châteaux culinary restraint.',
        {
          type: 'RETAIN_CURRENT',
          label: 'Retain as IDEMO Gastronomy Visual Benchmark',
          sourceTier: 'Priority 1: Existing Approved Benchmark Asset',
          projectedScore: 92,
          rationale: 'Meets Condé Nast Traveller / Relais & Châteaux benchmark standard. Keep as visual reference for Serbian culinary curation.',
        }
      );

    case 'mis-sumadija-rakia':
      return build(
        29, 23, 18, 14, 8, 'EXCEPTIONAL', 'RETAIN', 99,
        'Visual Benchmark: Authentic amber Šumadija rakia glass with fresh ripe plums and oak table texture; warm natural depth of field with zero artificial saturation.',
        {
          type: 'RETAIN_CURRENT',
          label: 'Retain as IDEMO Craft & Beverage Visual Benchmark',
          sourceTier: 'Priority 1: Existing Approved Benchmark Asset',
          projectedScore: 92,
          rationale: 'Sets the editorial lighting, natural colour palette, and tactile authenticity standard for Serbian gastronomy and artisan craft.',
        }
      );

    // ========================
    // PRIORITY 17 + REC 106
    // ========================
    case '106':
      return build(
        0, 14, 12, 9, 7, 'REPLACE', 'REPLACE', 1,
        'CRITICAL FAIL (0/30): Generic AI valley with waterfall and grazing sheep; completely fails to depict the distinctive layered karst limestone cauldrons of Rosomača Canyon (Rosomački Lonci). Already flagged REJECTED in provenance.',
        {
          type: 'COMMONS_CANDIDATE',
          label: 'Replace with Authentic Rosomača Canyon Layered Limestone Photo',
          ...COMMONS.ROSOMACA_24,
          projectedScore: 82,
          sourceTier: 'Priority 5: Wikimedia Commons (Verified CC BY-SA 4.0)',
          rationale: 'Unmistakable authentic photograph of the layered limestone gorge and emerald pools of Rosomački Lonci (Slavinjsko Grlo) on Stara Planina. Crisp 5184×3456 resolution with natural tones.',
        }
      );

    case '148':
      return build(
        0, 18, 15, 11, 8, 'REPLACE', 'REPLACE', 1,
        'CRITICAL FAIL (0/30): Displays Golubac Fortress instead of Ram Fortress & Silver Lake. Wrong landmark + duplicated across 3 surfaces.',
        {
          type: 'COMMONS_CANDIDATE',
          label: 'Replace with Authentic Ram Fortress Battlements Over Danube',
          ...COMMONS.RAM_BEDEMI,
          projectedScore: 83,
          sourceTier: 'Priority 5: Wikimedia Commons (Verified CC BY-SA 4.0)',
          rationale: 'Dramatic authentic view through Ram Fortress stone battlements opening onto the wide Danube river basin. Strong leading lines, 5152×3864 resolution, natural golden-light atmosphere.',
        }
      );

    case '119':
      return build(
        0, 18, 15, 11, 8, 'REPLACE', 'REPLACE', 1,
        'CRITICAL FAIL (0/30): Displays Golubac Fortress instead of Ottoman-era Fetislam Fortress & Kladovo riverfront. Wrong fortress 110 km upstream.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Acquisition Brief — Fetislam Fortress (Kladovo) Golden-Hour View',
          sourceTier: 'Priority 3: Tourism Organisation of Kladovo / TOS Official Press Archive',
          projectedScore: 88,
          rationale: 'Wikimedia Commons lacks a refined editorial-grade photograph of the newly restored Fetislam Fortress ramparts & Danube gate.',
          briefDetails: 'Source an authentic golden-hour landscape photograph (min 1800×1200, 3:2 or 4:3) from Tourism Organisation of Kladovo or TOS showing the restored Fetislam stone ramparts, Varoš Gate, and the wide Danube curve at Kladovo.',
        }
      );

    case '116':
      return build(
        0, 16, 13, 10, 7, 'REPLACE', 'REPLACE', 1,
        'CRITICAL FAIL (0/30): Displays fortified Manasija Monastery instead of Rača Monastery in Tara National Park. Wrong monastery and wrong region.',
        {
          type: 'COMMONS_CANDIDATE',
          label: 'Interim Upgrade: Authentic Rača Monastery Stone Church (Pair w/ Golden-Hour Brief)',
          ...COMMONS.RACA_05,
          projectedScore: 77,
          sourceTier: 'Priority 5: Wikimedia Commons (Verified CC BY-SA 3.0)',
          rationale: '100% authentic photograph of Rača Monastery church surrounded by Tara hills. Eliminates the factual Manasija error immediately; slight midday lighting/wire on far right can be subtly framed or upgraded later via Tara NP editorial shoot.',
        }
      );

    case '134':
      return build(
        0, 14, 11, 9, 7, 'REPLACE', 'REPLACE', 1,
        'CRITICAL FAIL (0/30): Shows generic copper rakija stills with a vat labeled "RAKIJA", completely misrepresenting Bukovo Monastery Winery (famous for Black Tamjanika monastic wines).',
        {
          type: 'COMMONS_CANDIDATE',
          label: 'Replace with Authentic Bukovo Monastery Grapevine Courtyard',
          ...COMMONS.BUKOVO_VINES,
          projectedScore: 80,
          sourceTier: 'Priority 5: Wikimedia Commons (Verified CC BY-SA 4.0)',
          rationale: 'Authentic photograph of Bukovo Monastery stone courtyard framed by lush grapevine arbors and monastic konak architecture. Immediately communicates "Wine Behind Monastery Walls" with zero fabrication.',
        }
      );

    case 'G-05':
      return build(
        0, 16, 13, 10, 7, 'REPLACE', 'REPLACE', 1,
        'CRITICAL FAIL (0/30): Shows Sirogojno wooden ethno village in Zlatibor instead of Šumadija traditional leather opanak craftsmanship.',
        {
          type: 'COMMONS_CANDIDATE',
          label: 'Replace with Authentic Artisanal Serbian Leather Opanak Study',
          ...COMMONS.OPANAK_RADIC,
          projectedScore: 84,
          sourceTier: 'Priority 5: Wikimedia Commons (Verified CC BY 2.0)',
          rationale: 'Crisp macro-editorial photograph (6000×4000, Sigma Art lens) showing hand-braided Serbian leather opanak craftsmanship against rich dark timber. High tactile prestige aligned with Monocle / Relais & Châteaux craft storytelling.',
        }
      );

    case '114':
      return build(
        0, 15, 13, 10, 7, 'REPLACE', 'REPLACE', 2,
        'CRITICAL FAIL (0/30): Shows Carska Bara aerial wetland instead of Obedska Bara oxbow nature reserve.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Acquisition Brief — Obedska Bara Oxbow Mirror & Heron Reserve',
          sourceTier: 'Priority 3: JP Vojvodinašume / Tourism Organisation of Vojvodina',
          projectedScore: 88,
          rationale: 'Commons category only offered close-up swan portraits (lacking sense of place). Obedska Bara warrants a serene early-morning mist shot over the horseshoe oxbow lake & oak canopy.',
          briefDetails: 'Acquire licensed wide editorial photograph (min 1800×1200) from JP Vojvodinašume or TOV showing Obedska Bara tranquil mirror-still oxbow water, lily pads, ancient Slavonian oaks, and soft morning mist (National Geographic Traveller mood).',
        }
      );

    case '111':
      return build(
        0, 17, 15, 11, 8, 'REPLACE', 'REPLACE', 2,
        'CRITICAL FAIL (0/30): Shows Tara National Park / Drina river canyon lookout instead of Golija Mountain UNESCO Biosphere Reserve.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Acquisition Brief — Golija UNESCO Forested Ridge & Mist Panorama',
          sourceTier: 'Priority 3: TOS / Golija Nature Park Official Archive',
          projectedScore: 89,
          rationale: 'Commons lacked editorial landscape photography for Golija (returned bird closeup and indoor group shot).',
          briefDetails: 'Acquire licensed atmospheric landscape photograph (min 1800×1200) of Golija’s dense spruce-beech biosphere slopes or Dajićko Lake in soft morning mist, evoking quiet alpine sanctuary (Aman / NatGeo Traveller aesthetic).',
        }
      );

    case '133':
      return build(
        0, 15, 12, 10, 8, 'REPLACE', 'REPLACE', 2,
        'CRITICAL FAIL (0/30): Authentic photograph of Rajačke Pimnice (Rajac), NOT Rogljevo Stone Wine Village (Rogljevačke Pimnice). Also suffers from harsh midday flat lighting.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Acquisition Brief — Rogljevačke Pimnice Stone Wine Cellars Lane',
          sourceTier: 'Priority 2/3: Rogljevo Winemakers Association / TO Negotin',
          projectedScore: 88,
          rationale: 'Commons search for Rogljevo returned village church & gravestones rather than the distinctive sandstone wine cellars.',
          briefDetails: 'Source warm late-afternoon editorial photograph (min 1800×1200) specifically of Rogljevo stone wine cellars (Rogljevačke pimnice) showing weathered timber doors, sandstone walls, and quiet cobblestone alley—visually distinct from Rajac.',
        }
      );

    case '137':
      return build(
        0, 16, 13, 10, 7, 'REPLACE', 'REPLACE', 2,
        'CRITICAL FAIL (0/30): Displays an AI-styled Šumadija winery estate rather than Župa Wine Country (Aleksandrovac / Tamjanika valley).',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Acquisition Brief — Župa (Aleksandrovac) Sunlit Tamjanika Vineyards',
          sourceTier: 'Priority 2/3: Župa Wine Route Partners (Spasić / Budimir / Ivanović) or TOS',
          projectedScore: 89,
          rationale: 'Commons had no usable vineyard photography for Župa/Aleksandrovac. Authentic partner winery photography will elevate brand credibility.',
          briefDetails: 'Request licensed golden-hour photograph (min 1800×1200) from a curated Župa heritage winery or TO Aleksandrovac showing rolling Tamjanika vine rows with Kopaonik/Goč ridges in the soft distance or rustic cellar tasting.',
        }
      );

    case '141':
      return build(
        0, 15, 12, 10, 7, 'REPLACE', 'REPLACE', 2,
        'CRITICAL FAIL (0/30): Shows cheese wheel visibly stamped "PIROT" on a Pirot kilim—geographically wrong for Sjenica / Pešter Plateau (200+ km away).',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Acquisition Brief — Authentic Sjenica Highland Breakfast Table (Pešter)',
          sourceTier: 'Priority 2/3: Pešter/Sjenica Culinary Host or Commissioned Editorial Shoot',
          projectedScore: 90,
          rationale: 'Commons only offered snowy bare-branch winter landscapes (no food or hospitality). Benchmark directly against Mačkat pršuta (#28).',
          briefDetails: 'Acquire/commission warm natural-light overhead/3-quarter table study (min 1600×1200) featuring authentic Sjenica white brined cheese (sjenički sir), buckwheat heljdopita, kajmak, and clay jug of sour milk with Pešter highland meadow in soft background.',
        }
      );

    case 'G-10':
      return build(
        0, 15, 12, 10, 7, 'REPLACE', 'REPLACE', 2,
        'CRITICAL FAIL (0/30): Same Pirot-stamped kačkavalj photo reused on Pešter Plateau Artisan Dairy Households—doubly inaccurate.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Acquisition Brief — Pešter Plateau Traditional Highland Dairy Craft',
          sourceTier: 'Priority 2/3: Sjenica Dairy Producers Association / TOS',
          projectedScore: 89,
          rationale: 'Requires distinct artisan dairy craft imagery separate from Rec 141 breakfast table.',
          briefDetails: 'Acquire authentic documentary-editorial photo (min 1600×1200) of wooden dairy tubs (kačice), fresh curd pressing, or grazing sheep herds on open Pešter highland pastures under soft golden light.',
        }
      );

    case '154':
      return build(
        0, 14, 11, 9, 7, 'REPLACE', 'REPLACE', 2,
        'CRITICAL FAIL (0/30): Shows an AI-styled outdoor Mediana Roman villa mosaic instead of the indoor Archaeological Hall of the National Museum of Niš.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Acquisition Brief — National Museum of Niš Archaeological Hall Interior',
          sourceTier: 'Priority 2/3: National Museum of Niš Official Press Office / TO Niš',
          projectedScore: 87,
          rationale: 'Commons interior photos suffered from severe glass reflection glare and tourist snapshots (64/100—rejected).',
          briefDetails: 'Request glare-free architectural/artifact press photograph (min 1800×1200) from National Museum of Niš highlighting the bronze portrait of Emperor Constantine or illuminated Roman archaeological hall without harsh flash reflections.',
        }
      );

    case 'PKG-028':
      return build(
        0, 15, 12, 10, 7, 'REPLACE', 'REPLACE', 2,
        'CRITICAL FAIL (0/30): Shows Pančevo silk-thread loom craft instead of Kovačica Naïve Art painter ateliers.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Acquisition Brief — Kovačica Naïve Art Painter Atelier (Babka / Gallery of Naïve Art)',
          sourceTier: 'Priority 2: Gallery of Naïve Art Kovačica / Gallery Babka (UNESCO Heritage Partner)',
          projectedScore: 91,
          rationale: 'Commons only showed harsh midday building exteriors and folk costumes. Note: existing asset #01 (kovacica_naive_art_gallery) appears AI-rendered and is flagged VERIFY—do NOT blindly clone it.',
          briefDetails: 'Request official editorial photographs (min 1800×1200) from Gallery of Naïve Art Kovačica or Gallery Babka depicting an authentic Slovak naïve painter at the easel or sunlit gallery wall of vibrant folk canvases (with artist credit).',
        }
      );

    case 'G-06':
      return build(
        0, 16, 13, 10, 7, 'REPLACE', 'REPLACE', 2,
        'CRITICAL FAIL (0/30): Shows Ovčar-Kablar cliffside monastery instead of Gradac & Mionica active river watermills (vodenice).',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Acquisition Brief — Active Wooden River Watermill (Vodenica) on Gradac / Mionica',
          sourceTier: 'Priority 2/3: TO Valjevo / TO Mionica / Gradac River Society',
          projectedScore: 88,
          rationale: 'Commons offered emerald Gradac river scenery (72/100) but lacked an actual active wooden watermill & millstone wheel.',
          briefDetails: 'Source an authentic atmospheric photograph (min 1800×1200) from TO Valjevo or TO Mionica showing an active mossy wooden watermill (vodenica potočara) on the crystal-clear Gradac or Toplica stream, or stone-ground flour wheel.',
        }
      );

    case 'G-07':
      return build(
        0, 16, 12, 10, 7, 'REPLACE', 'REPLACE', 2,
        'CRITICAL FAIL (0/30): Displays Niš Fortress Stambol Gate (also reused on 2 medical clinics!) instead of silver filigree master artisan work.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Acquisition Brief — Master Silver Filigree Workbench Close-Up (Niš)',
          sourceTier: 'Priority 2: Local Niš Filigree Master Studio / Ethnographic Craft Guild',
          projectedScore: 90,
          rationale: 'Zero suitable licensed filigree workbench photography on Commons; demands intimate Monocle-style craft macro photography.',
          briefDetails: 'Acquire or commission close-up natural-light workbench photograph (min 1600×1200) of master artisan hands shaping fine twisted silver wire filigree with traditional tweezers and wooden bench tools.',
        }
      );

    case 'G-08':
      return build(
        0, 18, 14, 11, 8, 'REPLACE', 'REPLACE', 2,
        'CRITICAL FAIL (0/30): Shows Sremski Karlovci town plaza instead of Srem oak & acacia cooperage barrel-making workshops.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Acquisition Brief — Srem Master Cooperage Oak Barrel Toasting Workshop',
          sourceTier: 'Priority 2: Traditional Srem / Fruška Gora Cooperage Partner (Bačvarija)',
          projectedScore: 90,
          rationale: 'No suitable licensed Serbian cooperage craft imagery on Commons; warm fire-toasting of Slavonian/Srem oak staves is pure Relais & Châteaux storytelling.',
          briefDetails: 'Source editorial workshop photograph (min 1600×1200) showing charred/toasted oak barrel staves, iron hoops, wood shavings, and warm directional workshop light at a Srem cooperage.',
        }
      );

    // ========================
    // KOVAČICA CROSS-CHECK
    // ========================
    case '36':
    case 'G-03':
      return build(
        16, 18, 15, 11, 8, 'VERIFY', 'VERIFY', 3,
        'PROVENANCE CHECK REQUIRED: Visually warm gallery room with naïve-style folk canvases, BUT close inspection reveals synthetic AI rendering textures and soft painted signage ("GALERIJA NAIVNE UMETNOSTI"). Cannot be certified as an authentic Kovačica museum photograph without provenance verification.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Verify Provenance or Replace w/ Real Gallery of Naïve Art Kovačica Photo',
          sourceTier: 'Priority 2: Gallery of Naïve Art Kovačica Official Press Asset',
          projectedScore: 90,
          rationale: 'Because Kovačica Naïve Art is UNESCO-inscribed Serbian cultural heritage, real partner-supplied photography of actual works/ateliers is vastly more prestigious than an AI approximation.',
          briefDetails: 'Confirm provenance of kovacica_naive_art_gallery_1778844026577.webp; if AI-generated, replace jointly with PKG-028 using distinct verified photographs from Gallery of Naïve Art Kovačica and a local painter’s atelier.',
        }
      );

    // ========================
    // MEDICAL CLINICS (ALL 16)
    // ========================
    case '35':
      return build(
        0, 15, 11, 8, 7, 'REPLACE', 'ACQUIRE_OFFICIAL', 1,
        'CRITICAL FAIL (0/30): Synthetic AI wellness room with fabricated "KINOKO" wood wall signage; also duplicated onto AHT Hair Restoration Clinic. Misrepresents Belgrade regenerative medicine.',
        makeClinicBrief('Curated Belgrade Regenerative Medicine Partner', 'Belgrade', 'regenerative & longevity medicine', 'AI spa with fabricated "KINOKO" signage')
      );
    case 'med-clinic-01':
      return build(
        0, 15, 10, 9, 7, 'REPLACE', 'ACQUIRE_OFFICIAL', 1,
        'CRITICAL FAIL (0/30): Unverified AI-rendered dental clinic interior; does not show the actual Cvejanović Dental Clinic premises.',
        makeClinicBrief('Cvejanović Dental Clinic', 'Belgrade', 'implantology & aesthetic dentistry', 'unverified AI-rendered dental room')
      );
    case 'med-clinic-02':
      return build(
        0, 13, 9, 7, 7, 'REPLACE', 'ACQUIRE_OFFICIAL', 1,
        'CRITICAL FAIL (0/30): Synthetic AI building facade displaying "DERMA CLINIC" (wrong clinic name & AI typography) for Bolnica Colić.',
        makeClinicBrief('Bolnica Colić', 'Belgrade', 'aesthetic & reconstructive surgery', 'AI facade reading "DERMA CLINIC"')
      );
    case 'med-clinic-03':
      return build(
        0, 14, 11, 8, 7, 'REPLACE', 'ACQUIRE_OFFICIAL', 1,
        'CRITICAL FAIL (0/30): Displays "ZEPTER HOTEL" indoor swimming pool (wrong business & hospitality venue) for Acibadem Bel Medic Plastic Surgery.',
        makeClinicBrief('Acibadem Bel Medic', 'Belgrade', 'corrective & plastic surgery', 'Zepter Hotel swimming pool')
      );
    case 'med-clinic-04':
      return build(
        0, 15, 11, 8, 7, 'REPLACE', 'ACQUIRE_OFFICIAL', 1,
        'CRITICAL FAIL (0/30): Synthetic AI head-spa room with fabricated "KINOKO" sign; does not depict AHT Hair Restoration Clinic Belgrade.',
        makeClinicBrief('AHT Hair Restoration Clinic', 'Belgrade', 'FUE/AHT hair restoration', 'AI head-spa with "KINOKO" text')
      );
    case 'med-clinic-05':
      return build(
        0, 11, 8, 6, 6, 'REPLACE', 'ACQUIRE_OFFICIAL', 1,
        'CRITICAL FAIL (0/30): Surreal AI glass pavilion floating on a forest boardwalk reading "AESTHETICA TARA" for Diva Laser & Aesthetic Dermatology Center in Belgrade.',
        makeClinicBrief('Diva Laser & Aesthetic Dermatology Center', 'Belgrade', 'laser & dermatology', 'surreal AI forest pavilion reading "AESTHETICA TARA"')
      );
    case 'med-clinic-06':
      return build(
        0, 13, 9, 7, 7, 'REPLACE', 'ACQUIRE_OFFICIAL', 1,
        'CRITICAL FAIL (0/30): Severe factual absurdity — shows a woman having her hair washed in a Japanese head-spa salon sink for Special Hospital Sveti Vid (Ophthalmology)!',
        makeClinicBrief('Special Hospital Sveti Vid', 'Belgrade', 'ophthalmology & eye surgery', 'hair-washing salon sink image')
      );
    case 'med-clinic-07':
      return build(
        0, 13, 9, 8, 7, 'REPLACE', 'ACQUIRE_OFFICIAL', 1,
        'CRITICAL FAIL (0/30): Generic AI physical-rehab room with "REHAB" wall sign for Profesional Eye Hospital (Laser Vision Center).',
        makeClinicBrief('Profesional Eye Hospital', 'Belgrade', 'laser vision & ophthalmology', 'AI rehab room with "REHAB" sign')
      );
    case 'med-clinic-08':
      return build(
        0, 13, 9, 8, 7, 'REPLACE', 'ACQUIRE_OFFICIAL', 1,
        'CRITICAL FAIL (0/30): Same generic AI "REHAB" room duplicated onto Acibadem Bel Medic Executive Diagnostics & Orthopedics.',
        makeClinicBrief('Acibadem Bel Medic (Diagnostics & Orthopedics)', 'Belgrade', 'executive diagnostics & orthopedics', 'generic AI "REHAB" room duplicated from med-clinic-07')
      );
    case 'med-clinic-09':
      return build(
        0, 15, 10, 9, 7, 'REPLACE', 'ACQUIRE_OFFICIAL', 1,
        'CRITICAL FAIL (0/30): Unverified AI-rendered dental office (filename references unrelated "Popovic Dental") assigned to Dental Studio Novi Sad.',
        makeClinicBrief('Dental Studio Novi Sad', 'Novi Sad', 'implantology & prosthetics', 'unrelated AI dental render')
      );
    case 'med-clinic-10':
      return build(
        0, 18, 12, 9, 8, 'REPLACE', 'ACQUIRE_OFFICIAL', 1,
        'CRITICAL FAIL (0/30): Authentic photograph of the Gallery of Matica Srpska art museum assigned to Poliklinika Consilium (medical clinic)!',
        makeClinicBrief('Poliklinika Consilium', 'Novi Sad', 'dermatology & diagnostics', 'Gallery of Matica Srpska art museum photo')
      );
    case 'med-clinic-11':
      return build(
        0, 18, 12, 9, 8, 'REPLACE', 'ACQUIRE_OFFICIAL', 1,
        'CRITICAL FAIL (0/30): Same Gallery of Matica Srpska art museum photo assigned to Vidar Orasis Swiss Eye Hospital!',
        makeClinicBrief('Vidar Orasis Swiss Eye Hospital', 'Novi Sad', 'Swiss ophthalmology & eye care', 'Gallery of Matica Srpska art museum photo')
      );
    case 'med-clinic-12':
      return build(
        0, 16, 13, 9, 7, 'REPLACE', 'ACQUIRE_OFFICIAL', 1,
        'CRITICAL FAIL (0/30): Sunset lakeside Palić Art Nouveau villa illustration used for Dental Clinic Palić.',
        makeClinicBrief('Dental Clinic Palić', 'Palić / Subotica', 'dental implant & smile clinic', 'lakeside villa sunset instead of clinic')
      );
    case 'med-clinic-13':
      return build(
        0, 16, 12, 9, 7, 'REPLACE', 'ACQUIRE_OFFICIAL', 1,
        'CRITICAL FAIL (0/30): Niš Fortress Ottoman stone gate (Stambol Gate) assigned to Klinika Maja Niš Eye & Laser Center!',
        makeClinicBrief('Klinika Maja Niš', 'Niš', 'eye & laser vision surgery', 'Niš Fortress Stambol Gate landmark')
      );
    case 'med-clinic-14':
      return build(
        0, 16, 12, 9, 7, 'REPLACE', 'ACQUIRE_OFFICIAL', 1,
        'CRITICAL FAIL (0/30): Same Niš Fortress Stambol Gate photo assigned to Poliklinika Human Executive Diagnostics!',
        makeClinicBrief('Poliklinika Human', 'Niš', 'executive diagnostics & rehabilitation', 'Niš Fortress Stambol Gate landmark')
      );
    case 'med-clinic-15':
      return build(
        0, 14, 10, 8, 7, 'REPLACE', 'ACQUIRE_OFFICIAL', 1,
        'CRITICAL FAIL (0/30): Synthetic AI lobby with "Vrnjačka Banja" wall lettering instead of real Special Hospital Merkur architecture/thermal clinic.',
        makeClinicBrief('Special Hospital Merkur', 'Vrnjačka Banja', 'medical rehabilitation & endocrinology', 'AI lobby with synthetic wall text')
      );

    // ========================
    // WELCOME / HOME FEATURED
    // ========================
    case 'WELCOME-HERO-SUN':
      return build(
        30, 24, 18, 15, 8, 'EXCEPTIONAL', 'RETAIN', 99,
        'Protected Frozen Welcome Screen Emblem (Principles 17 & Section 9): High-craft bespoke identity emblem locked to aspect-[1122/1402] with seamless ivory integration.',
        {
          type: 'RETAIN_CURRENT',
          label: 'Protected — Frozen Welcome Screen Standard (No Change)',
          sourceTier: 'Priority 1: Frozen Constitutional Brand Asset',
          projectedScore: 95,
          rationale: 'Protected under IDEMO Design Constitution Section 9. Never modify without explicit Creator decree.',
        }
      );

    case 'WELCOME-HERO-THU':
      return build(
        26, 22, 18, 13, 8, 'PREMIUM', 'VERIFY', 6,
        'Strong National Geographic Traveller atmosphere: misty morning forest canopy opening onto the emerald Drina canyon from Banjska Stena. Verify photographic provenance (slight AI smoothness in mist) before permanent canonical seal.',
        {
          type: 'RETAIN_CURRENT',
          label: 'Retain (Verify Original Photo Provenance vs AI Generation)',
          sourceTier: 'Priority 1: Strong Existing Asset — Provenance Verification Only',
          projectedScore: 87,
          rationale: 'Visually compelling and geographically recognizable. Confirm whether real photograph or AI-generated; if AI, optionally upgrade later to a licensed real Banjska Stena sunrise photo.',
        }
      );

    case 'WELCOME-HERO-MON':
      return build(
        26, 21, 17, 12, 8, 'PREMIUM', 'VERIFY', 6,
        'Iconic, instantly recognizable Uvac River meanders with strong depth and crisp turquoise-limestone contrast. Verify real-photo provenance (light AI smoothness in distant hills).',
        {
          type: 'RETAIN_CURRENT',
          label: 'Retain (Verify Original Photo Provenance vs AI Generation)',
          sourceTier: 'Priority 1: Strong Existing Asset — Provenance Verification Only',
          projectedScore: 84,
          rationale: 'High emotional pull as Home #1 flagship card. Keep while verifying provenance; ensure Low-Signal caching preserves it cleanly.',
        }
      );

    case 'WELCOME-HERO-TUE':
      return build(
        25, 20, 16, 12, 8, 'PREMIUM', 'VERIFY', 6,
        'Dramatic river-level framing of Golubac Fortress towers against the Danube cliffs (accurate for Golubac itself; critical error only where misassigned to 119/148). Slight AI painterly smoothing on stone.',
        {
          type: 'RETAIN_CURRENT',
          label: 'Retain for Golubac Only (Remove from 119 & 148; Verify Provenance)',
          sourceTier: 'Priority 1: Strong Existing Asset — Scope to Golubac Only',
          projectedScore: 81,
          rationale: 'Works strongly for Golubac Fortress Tuesday Highlight once decoupled from Fetislam (119) and Ram (148).',
        }
      );

    case 'WELCOME-HERO-SAT':
      return build(
        24, 20, 16, 12, 8, 'PREMIUM', 'VERIFY', 6,
        'Warm golden-hour Baroque rooftops and church spires of Sremski Karlovci (accurate for Karlovci itself; error only on G-08 Cooperage). Verify provenance.',
        {
          type: 'RETAIN_CURRENT',
          label: 'Retain for Sremski Karlovci Only (Remove from G-08; Verify Provenance)',
          sourceTier: 'Priority 1: Strong Existing Asset — Scope to Karlovci Only',
          projectedScore: 80,
          rationale: 'Inviting Condé Nast Traveller golden palette for Sremski Karlovci once removed from Srem Cooperage (G-08).',
        }
      );

    case 'WELCOME-HERO-WED':
      return build(
        23, 18, 14, 13, 8, 'IMPROVE', 'UPGRADE', 5,
        'Recognizable Manasija fortified walls and Resava church silhouette, BUT visibly synthetic AI aerial smoothing reduces architectural authenticity (also misassigned to Rec 116 Rača).',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Upgrade to Authentic Editorial Aerial/Architectural Photo of Manasija',
          sourceTier: 'Priority 3: TOS / Republic Institute for Protection of Cultural Monuments',
          projectedScore: 89,
          rationale: 'As a Wednesday Welcome Hero showcase, Manasija deserves real stone texture and natural golden-hour photography rather than an AI aerial rendering.',
          briefDetails: 'Source real high-resolution photograph (min 2000×1333) of Manasija Monastery fortified towers and Holy Trinity church from TOS press library or licensed Serbian architectural photographer.',
        }
      );

    case 'HOME-INSIDER-KAFANA':
      return build(
        22, 18, 15, 12, 8, 'IMPROVE', 'UPGRADE', 5,
        'Warm atmospheric candlelight along a Danube river terrace; works effectively at 78×50px Insider Discovery thumbnail scale, though closer view reveals soft AI chalkboard menu lettering.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Upgrade to Real Zemun / Skadarlija Heritage Kafana Evening Photo',
          sourceTier: 'Priority 2: Curated Belgrade Heritage Kafana Partner (Šaran / Reka / Znak Pitanja)',
          projectedScore: 88,
          rationale: 'Acceptable short-term at tiny thumbnail scale, but an authentic candlelit table photo from a real partner kafana will eliminate AI signage softness.',
          briefDetails: 'Acquire genuine warm-light editorial photo of checkered linen, copper džezva or wine glasses by the Danube in Zemun / historic Skadarlija courtyard.',
        }
      );

    case 'WELCOME-HERO-FRI':
      return build(
        18, 14, 12, 11, 9, 'REPLACE', 'REPLACE', 2,
        'BRAND MISMATCH (<70): Oversaturated purple/magenta neon AI HDR river club with visible "FREESTYLER" club signage. Clashes directly with IDEMO understated editorial luxury (Monocle / Aman tone).',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Replace w/ Refined Belgrade Sava/Danube Confluence Blue-Hour Photo',
          sourceTier: 'Priority 3: TO Belgrade / Licensed Belgrade Editorial Photographer',
          projectedScore: 89,
          rationale: 'Friday evening Belgrade nightlife should evoke sophisticated waterfront dining, jazz barges, and illuminated Kalemegdan/Beton Hala reflections—never garish purple club neon.',
          briefDetails: 'Source an atmospheric blue-hour architectural photograph (min 2000×1333) of Belgrade’s Sava-Danube confluence, illuminated Beton Hala waterfront terraces, and warm golden lights reflecting on dark water.',
        }
      );

    // ========================
    // SEASONAL HIGHLIGHTS (12)
    // ========================
    case 'SEASONAL-AUGUST':
      return build(
        10, 11, 11, 13, 7, 'REPLACE', 'REPLACE', 1,
        'CRITICAL VISUAL & DATE DEFECT (52/100): Contains dated "GUČA 2024" banner text (app copy says AUGUST 2027!), severely AI-distorted crowd faces, AND loses 66.7% width in 310×480 portrait card.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Urgent Portrait Replacement (2:3) — Golden-Hour Brass Trumpet Detail / Dragačevo Summer',
          sourceTier: 'Priority 3/4: TOS Official Press Archive / Licensed Editorial Portrait',
          projectedScore: 88,
          rationale: 'Remove dated "2024" text and distorted AI faces immediately. A crisp vertical close-up of gleaming brass trumpets in warm evening light or serene Drina summer retreat fits Condé Nast Traveller.',
          briefDetails: 'Acquire vertical/portrait photograph (min 1200×1800, 2:3 ratio) with clean top/bottom breathing room for card typography—no date banners, no chaotic AI crowds.',
        }
      );

    case 'SEASONAL-JANUARY':
      return build(
        18, 13, 12, 10, 5, 'REPLACE', 'REPLACE', 2,
        'Generic tourist-brochure ski slope snapshot with flat winter lighting; 1408×768 landscape loses 66.7% width in portrait Seasonal card.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Portrait Replacement (2:3) — Kopaonik Frosted Pine Sanctuary at Dusk',
          sourceTier: 'Priority 2/3: Viceroy Kopaonik / Grand Kopaonik / TOS Press Kit',
          projectedScore: 88,
          rationale: 'Replace generic ski run with an Aman-inspired snowy spruce & warm alpine chalet glow composed natively in 2:3 vertical portrait.',
          briefDetails: 'Acquire vertical portrait photo (min 1200×1800) of snow-laden Kopaonik evergreens at blue hour with soft chalet warmth and generous negative space in upper third.',
        }
      );

    case 'SEASONAL-JULY':
      return build(
        18, 14, 13, 12, 5, 'REPLACE', 'REPLACE', 2,
        'Saturated teal/orange festival crowd laser shot with zero visual breathing room; heavy landscape-to-portrait crop (66.7% loss) leaves cluttered text legibility.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Portrait Replacement (2:3) — Petrovaradin Fortress Illuminated Summer Dusk',
          sourceTier: 'Priority 3: EXIT Festival Official Press / TO Novi Sad',
          projectedScore: 87,
          rationale: 'An atmospheric vertical view of Petrovaradin Fortress walls glowing over the Danube at twilight evokes festival magic with Monocle elegance.',
          briefDetails: 'Acquire official vertical portrait photograph (min 1200×1800) of Petrovaradin Fortress ramparts and Danube twilight lights during summer cultural season.',
        }
      );

    case 'SEASONAL-OCTOBER':
      return build(
        20, 15, 14, 11, 4, 'REPLACE', 'REPLACE', 2,
        'WORST ASPECT RATIO MISMATCH (2.36:1 ultra-wide 1584×672 inside 0.65:1 portrait card = 74.1% horizontal crop loss!). Warm autumn palette is pleasant, but focal valley composition is destroyed.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Portrait Replacement (2:3) — Tara Autumn Beech Canopy & Mist',
          sourceTier: 'Priority 3: Tara National Park / TOS Autumn Archive',
          projectedScore: 89,
          rationale: 'Needs a native 2:3 vertical autumn woodland/canyon composition so 0% of the subject is sheared off.',
          briefDetails: 'Acquire vertical portrait photo (min 1200×1800) of golden-crimson Tara autumn slopes descending into misty emerald water.',
        }
      );

    case 'SEASONAL-MARCH':
      return build(
        20, 15, 13, 13, 7, 'REPLACE', 'REPLACE', 3,
        'Near-duplicate AI aerial view of Manasija Monastery (visually repetitive with Welcome Wednesday Hero & Rec 116) plus 66.7% portrait crop loss.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Portrait Replacement (2:3) — Studenica Marble Portal or Belgrade Secession Architecture',
          sourceTier: 'Priority 3: TOS Heritage Press Archive',
          projectedScore: 88,
          rationale: 'Eliminates visual repetition with Manasija and showcases Serbian architectural heritage in crisp native portrait framing.',
          briefDetails: 'Acquire vertical portrait photo (min 1200×1800) of Studenica Monastery’s sculpted white marble facade or Belgrade historic architectural colonnade in crisp spring sunlight.',
        }
      );

    case 'SEASONAL-APRIL':
      return build(
        21, 16, 14, 13, 6, 'IMPROVE', 'UPGRADE', 4,
        'Pleasant sunlit Fruška Gora spring woodland trail, slightly generic/AI-soft, and suffers 66.7% horizontal crop loss inside portrait card.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Portrait Upgrade (2:3) — Fruška Gora Spring Monastic Orchard & Linden Path',
          sourceTier: 'Priority 3: Fruška Gora National Park / TO Vojvodina',
          projectedScore: 86,
          rationale: 'Native 2:3 vertical woodland framing will preserve dappled spring light and trail depth without severe cropping.',
          briefDetails: 'Acquire vertical portrait photo (min 1200×1800) of fresh spring beech forest & blossoming orchards on Fruška Gora.',
        }
      );

    case 'SEASONAL-FEBRUARY':
      return build(
        22, 17, 15, 12, 6, 'IMPROVE', 'UPGRADE', 4,
        'Evocative steaming outdoor thermal pool in winter snow (Aman mood!), but 1408×768 landscape loses 66.7% width in portrait card and appears AI-rendered.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Portrait Upgrade (2:3) — Real Serbian Thermal Pool Steam in Winter (Fruške Terme / Vrnjačka)',
          sourceTier: 'Priority 2: Partner Thermal Resort Press Photography',
          projectedScore: 89,
          rationale: 'Strong editorial concept already; upgrade from landscape AI render to an authentic 2:3 vertical partner resort thermal photograph.',
          briefDetails: 'Request vertical portrait press image (min 1200×1800) from Fruške Terme, Prolom, or Vrnjačka Banja showing rising thermal steam against crisp winter sky.',
        }
      );

    case 'SEASONAL-MAY':
      return build(
        22, 17, 15, 12, 6, 'IMPROVE', 'UPGRADE', 4,
        'Tranquil misty wooden boat on Zasavica wetland; attractive calm mood, but 66.7% landscape-to-portrait crop slices off half the wooden skiff.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Portrait Upgrade (2:3) — Zasavica Nature Reserve Vertical Morning Mist',
          sourceTier: 'Priority 3: Zasavica Special Nature Reserve / TO Vojvodina',
          projectedScore: 87,
          rationale: 'Keep the serene morning-mist water aesthetic in a native 2:3 vertical composition.',
          briefDetails: 'Acquire vertical portrait photograph (min 1200×1800) of mirror-calm Zasavica waterway framed by spring willows.',
        }
      );

    case 'SEASONAL-JUNE':
      return build(
        22, 18, 15, 13, 6, 'IMPROVE', 'UPGRADE', 4,
        'Strong Monocle-esque creative golden-hour atmosphere at Belgrade Silosi waterfront; downgraded primarily due to 66.7% landscape-to-portrait crop and AI texture softness.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Portrait Upgrade (2:3) — Silosi Belgrade Danube Concrete Towers at Golden Hour',
          sourceTier: 'Priority 2: Gaia Pokret / Silosi Belgrade Official Press Photography',
          projectedScore: 89,
          rationale: 'Silosi’s tall vertical concrete cylinders are naturally suited to a true 2:3 portrait frame!',
          briefDetails: 'Request official vertical golden-hour photograph (min 1200×1800) from Silosi Belgrade showing the iconic riverside silos and warm summer evening gathering.',
        }
      );

    case 'SEASONAL-SEPTEMBER':
      return build(
        22, 18, 15, 13, 6, 'IMPROVE', 'UPGRADE', 4,
        'Warm amber vineyard harvest hills with refined Relais & Châteaux light; needs native 2:3 vertical framing to eliminate 66.7% horizontal crop loss.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Portrait Upgrade (2:3) — Serbian Autumn Vineyard Rows & Grape Harvest',
          sourceTier: 'Priority 2: Partner Winery (Kovačević / Aleksandrović / Zvonko Bogdan)',
          projectedScore: 89,
          rationale: 'Upgrade to an authentic vertical partner vineyard harvest portrait with warm autumn depth.',
          briefDetails: 'Acquire vertical portrait photo (min 1200×1800) of golden September vine rows or hand-harvested Serbian grapes in soft afternoon light.',
        }
      );

    case 'SEASONAL-DECEMBER':
      return build(
        23, 18, 16, 12, 6, 'IMPROVE', 'UPGRADE', 4,
        'Charming snow-dusted Zemun Gardoš rooftops & warm lantern glow; strong seasonal emotion, held back only by 66.7% landscape-to-portrait crop and slight AI softness.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Portrait Upgrade (2:3) — Real Winter Dusk View of Gardoš Tower & Zemun Cobblestones',
          sourceTier: 'Priority 3: TO Belgrade / Licensed Architectural Photographer',
          projectedScore: 90,
          rationale: 'The Gardoš Tower + snow-dusted tiled roofs silhouette is naturally vertical and will look extraordinary in true 2:3 portrait.',
          briefDetails: 'Acquire authentic vertical portrait photo (min 1200×1800) of snow-dusted Zemun rooftops and warm evening streetlights ascending toward Gardoš.',
        }
      );

    case 'SEASONAL-NOVEMBER':
      return build(
        24, 18, 16, 12, 6, 'IMPROVE', 'UPGRADE', 4,
        'Strongest visual composition among the 12 seasonal images: monumental Saint Sava Temple glowing warmly in atmospheric November fog. Needs native 2:3 vertical framing to eliminate 66.7% crop loss.',
        {
          type: 'ACQUISITION_BRIEF',
          label: 'Portrait Upgrade (2:3) — Saint Sava Temple Illuminated Dome in Autumn Mist',
          sourceTier: 'Priority 3: TO Belgrade / Licensed Belgrade Photographer',
          projectedScore: 91,
          rationale: 'Preserve this exact understated architectural mist mood using a native vertical architectural photograph.',
          briefDetails: 'Acquire authentic vertical portrait photo (min 1200×1800) of Saint Sava Temple illuminated softly at dusk or in crisp autumn mist with clean upper negative space.',
        }
      );

    default:
      throw new Error(`Unhandled Batch 1 item: ${manifestItem.id}`);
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
  const manifest = JSON.parse(
    fs.readFileSync(path.join(OUT_DIR, 'batch1_dedup_manifest.json'), 'utf8')
  );

  const evaluations: EvaluatedAssignment[] = [];
  for (const grp of manifest.groups) {
    for (const item of grp.items) {
      evaluations.push(scoreEntry(item, grp));
    }
  }

  // Sort by priorityRank asc, then totalScore asc (worst/highest-impact first)
  evaluations.sort((a, b) => a.priorityRank - b.priorityRank || a.totalScore - b.totalScore || a.id.localeCompare(b.id));

  // Summary metrics
  const tierCounts: Record<string, number> = { EXCEPTIONAL: 0, PREMIUM: 0, IMPROVE: 0, REPLACE: 0, VERIFY: 0 };
  const decisionCounts: Record<string, number> = { RETAIN: 0, UPGRADE: 0, REPLACE: 0, ACQUIRE_OFFICIAL: 0, VERIFY: 0 };
  const bucketCounts: Record<string, number> = {};
  let commonsReady = 0;
  let clinicBriefs = 0;
  let editorialBriefs = 0;
  let retainCount = 0;

  for (const e of evaluations) {
    tierCounts[e.tier] = (tierCounts[e.tier] || 0) + 1;
    decisionCounts[e.editorialDecision] = (decisionCounts[e.editorialDecision] || 0) + 1;
    bucketCounts[e.bucket] = (bucketCounts[e.bucket] || 0) + 1;
    if (e.replacement.type === 'COMMONS_CANDIDATE') commonsReady++;
    else if (e.replacement.type === 'OFFICIAL_CLINIC_BRIEF') clinicBriefs++;
    else if (e.replacement.type === 'ACQUISITION_BRIEF') editorialBriefs++;
    else retainCount++;
  }

  const avgScore = Number((evaluations.reduce((s, e) => s + e.totalScore, 0) / evaluations.length).toFixed(1));

  const jsonOutput = {
    phase: 'Phase 1B — Batch 1',
    generatedAt: new Date().toISOString(),
    scope: 'Serbia (RS) — Priority Mismatches (17), Rec 106, Medical Clinics (15+1), Welcome/Home (8), Seasonal Highlights (12), Benchmarks & Cross-checks (4)',
    totals: {
      assignments: evaluations.length,
      uniqueAssetsInspected: manifest.uniqueAssets,
      averageScore: avgScore,
      tierCounts,
      decisionCounts,
      bucketCounts,
      replacementBreakdown: {
        verifiedCommonsReady: commonsReady,
        officialClinicAcquisitionBriefs: clinicBriefs,
        editorialAcquisitionBriefs: editorialBriefs,
        retainOrProvenanceCheck: retainCount,
      },
    },
    evaluations,
  };

  fs.writeFileSync(path.join(OUT_DIR, 'batch1_editorial_results.json'), JSON.stringify(jsonOutput, null, 2));

  // CSV Register
  const headers = [
    'Priority_Rank',
    'Item_ID',
    'Title',
    'Bucket',
    'Surface',
    'Category',
    'Current_Filename',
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

  fs.writeFileSync(path.join(OUT_DIR, 'batch1_scoring_register.csv'), csvRows.join('\n'), 'utf8');

  // Lightweight Side-by-Side Visual Editorial Review HTML (IDEMO Editorial Luxury Theme)
  const bucketLabels: Record<string, string> = {
    PRIORITY_17: 'Priority Mismatches (17)',
    REC_106_ROSOMACA: 'Rec 106 Rosomača Canyon',
    MEDICAL_CLINICS: 'Medical Clinics (15)',
    WELCOME_HOME: 'Welcome & Home (8)',
    SEASONAL: 'Seasonal Highlights (12)',
    KOVACICA_CROSSCHECK: 'Kovačica Cross-check (2)',
    BENCHMARK_REF: 'Visual Benchmarks (2)',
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
      const rightPanel =
        e.replacement.type === 'COMMONS_CANDIDATE' && e.replacement.thumbUrl
          ? `
            <div class="photo-box">
              <img src="${escapeHtml(e.replacement.thumbUrl)}" alt="${escapeHtml(e.replacement.label)}" loading="lazy" />
              <span class="img-tag tag-good">PROPOSED • ${e.replacement.projectedScore}/100</span>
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
            <div class="brief-panel ${e.replacement.type === 'OFFICIAL_CLINIC_BRIEF' ? 'brief-clinic' : 'brief-acquire'}">
              <div class="brief-kicker">${
                e.replacement.type === 'OFFICIAL_CLINIC_BRIEF'
                  ? '✚ OFFICIAL CLINIC ACQUISITION BRIEF (NO AI / NO STOCK)'
                  : '◎ PROFESSIONAL PHOTOGRAPHY ACQUISITION BRIEF'
              }</div>
              <div class="brief-title">${escapeHtml(e.replacement.label)}</div>
              <div class="meta-sub">${escapeHtml(e.replacement.sourceTier)} · Target Score: ${e.replacement.projectedScore}/100</div>
              <p class="meta-text"><strong>Why not generic stock/Commons:</strong> ${escapeHtml(e.replacement.rationale)}</p>
              ${e.replacement.briefDetails ? `<p class="brief-spec"><strong>Shoot / Acquisition Spec:</strong> ${escapeHtml(e.replacement.briefDetails)}</p>` : ''}
            </div>`;

      return `
      <article class="review-card" data-id="${escapeHtml(e.id)}" data-bucket="${escapeHtml(e.bucket)}" data-tier="${escapeHtml(e.tier)}" data-rtype="${escapeHtml(e.replacement.type)}" data-search="${escapeHtml((e.id + ' ' + e.title + ' ' + e.filename + ' ' + e.category).toLowerCase())}">
        <div class="card-head">
          <div>
            <span class="rec-id">${escapeHtml(e.id)}</span>
            <span class="cat-label">${escapeHtml(bucketLabels[e.bucket] || e.bucket)} · ${escapeHtml(e.category)}</span>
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
              <img src="${escapeHtml(e.resolvedUrl)}" alt="${escapeHtml(e.title)}" loading="${idx < 6 ? 'eager' : 'lazy'}" />
              <span class="img-tag tag-curr">CURRENT • ${escapeHtml(e.dimensions)} (${e.aspectRatio}:1)</span>
            </div>
            <div class="meta-box">
              <div class="pillars">
                <span title="Geographical & Factual Accuracy">Acc <strong>${e.scoreAccuracy}</strong>/30</span>
                <span title="Composition & Technical Quality">Comp <strong>${e.scoreComposition}</strong>/25</span>
                <span title="Emotional Appeal">Emo <strong>${e.scoreEmotion}</strong>/20</span>
                <span title="Premium Brand Consistency">Brand <strong>${e.scoreBrand}</strong>/15</span>
                <span title="Mobile Framing & Legibility">Mob <strong>${e.scoreMobile}</strong>/10</span>
              </div>
              <div class="filename-line"><code>${escapeHtml(e.filename)}</code> · Tile #${String(e.tileIndex).padStart(2, '0')}</div>
              <p class="meta-text">${escapeHtml(e.visualCritique)}</p>
            </div>
          </div>

          <div class="pane">
            ${rightPanel}
          </div>
        </div>

        <div class="decision-row">
          <span class="rec-suggestion">Recommended: <strong>${escapeHtml(e.editorialDecision)}</strong></span>
          <div class="decision-btns" role="group" aria-label="Creator decision">
            <button type="button" class="dec-btn" data-decision="APPROVE_PROPOSED" onclick="setDecision('${escapeHtml(e.id)}', 'APPROVE_PROPOSED', this)">Approve Proposal</button>
            <button type="button" class="dec-btn" data-decision="COMMISSION_SHOOT" onclick="setDecision('${escapeHtml(e.id)}', 'COMMISSION_SHOOT', this)">Request Custom Photo</button>
            <button type="button" class="dec-btn" data-decision="KEEP_CURRENT" onclick="setDecision('${escapeHtml(e.id)}', 'KEEP_CURRENT', this)">Keep Current</button>
            <button type="button" class="dec-btn" data-decision="HOLD" onclick="setDecision('${escapeHtml(e.id)}', 'HOLD', this)">Hold</button>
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
<title>IDEMO Serbia — Phase 1B (Batch 1) Visual Editorial Review</title>
<style>
  :root {
    --ivory: #FAF9F5;
    --sand: #F1EDE4;
    --border: #DED9CD;
    --ink: #1D1F19;
    --muted: #5F5D54;
    --oxblood: #800020;
    --forest: #1E3A2A;
    --white: #FFFFFF;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: var(--ivory);
    color: var(--ink);
    font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif;
    line-height: 1.48;
  }
  header {
    background: var(--white);
    border-bottom: 1px solid var(--border);
    padding: 28px 24px 20px;
  }
  .wrap { max-width: 1260px; margin: 0 auto; }
  .kicker {
    font-size: 11px;
    letter-spacing: 0.22em;
    text-transform: uppercase;
    font-weight: 800;
    color: var(--oxblood);
  }
  h1 {
    margin: 6px 0 6px;
    font-family: Georgia, "Playfair Display", serif;
    font-size: clamp(24px, 3vw, 34px);
    letter-spacing: -0.02em;
  }
  .lead { margin: 0; color: var(--muted); max-width: 820px; font-size: 14.5px; }
  .kpi-strip {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 10px;
    margin-top: 18px;
  }
  .kpi {
    background: var(--ivory);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 12px 14px;
  }
  .kpi .v { font-family: Georgia, serif; font-size: 24px; font-weight: 700; color: var(--ink); }
  .kpi .l { font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: var(--muted); font-weight: 700; }
  .kpi.danger .v { color: var(--oxblood); }
  .kpi.good .v { color: var(--forest); }
  .toolbar {
    position: sticky;
    top: 0;
    z-index: 40;
    background: rgba(250,249,245,0.96);
    backdrop-filter: blur(8px);
    border-bottom: 1px solid var(--border);
    padding: 12px 24px;
  }
  .toolbar-inner {
    max-width: 1260px;
    margin: 0 auto;
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
  }
  .filters { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  select, input[type="search"] {
    padding: 8px 12px;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: var(--white);
    color: var(--ink);
    font-size: 13px;
  }
  .actions { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  .btn-primary, .btn-outline {
    padding: 8px 14px;
    border-radius: 8px;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .btn-primary { background: var(--oxblood); color: #fff; border: 1px solid var(--oxblood); }
  .btn-outline { background: var(--white); color: var(--ink); border: 1px solid var(--border); }
  main { padding: 22px 24px 64px; }
  .summary-box {
    background: var(--white);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 18px 20px;
    margin-bottom: 22px;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 16px;
  }
  .summary-box h2 {
    margin: 0 0 6px;
    font-family: Georgia, serif;
    font-size: 17px;
  }
  .summary-box ul { margin: 0; padding-left: 18px; font-size: 13px; color: var(--muted); }
  .summary-box li { margin-bottom: 4px; }
  .review-card {
    background: var(--white);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 18px;
    margin-bottom: 18px;
    box-shadow: 0 2px 10px rgba(29,31,25,0.04);
  }
  .card-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
    margin-bottom: 14px;
    padding-bottom: 12px;
    border-bottom: 1px solid var(--sand);
  }
  .rec-id {
    display: inline-block;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 12px;
    font-weight: 700;
    background: var(--sand);
    padding: 2px 8px;
    border-radius: 6px;
    margin-right: 8px;
  }
  .cat-label { font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.1em; color: var(--muted); font-weight: 700; }
  .rec-title { margin: 4px 0 0; font-family: Georgia, serif; font-size: 20px; line-height: 1.2; }
  .score-summary { display: flex; align-items: center; gap: 10px; shrink: 0; }
  .tier-badge {
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.1em;
    padding: 4px 10px;
    border-radius: 6px;
    border: 1px solid transparent;
    white-space: nowrap;
  }
  .score-num { font-family: Georgia, serif; font-size: 24px; font-weight: 700; white-space: nowrap; }
  .score-num small { font-size: 12px; color: var(--muted); font-weight: 500; }
  .compare-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }
  @media (max-width: 820px) { .compare-grid { grid-template-columns: 1fr; } }
  .pane { display: flex; flex-direction: column; gap: 10px; }
  .photo-box {
    position: relative;
    aspect-ratio: 16 / 10;
    border-radius: 12px;
    overflow: hidden;
    background: var(--sand);
    border: 1px solid var(--border);
  }
  .photo-box img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .img-tag {
    position: absolute;
    left: 10px;
    bottom: 10px;
    padding: 4px 9px;
    border-radius: 6px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.04em;
    backdrop-filter: blur(6px);
  }
  .tag-curr { background: rgba(29,31,25,0.82); color: #FAF9F5; }
  .tag-good { background: rgba(30,58,42,0.9); color: #FAF9F5; }
  .meta-box { font-size: 13px; }
  .pillars {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 6px;
  }
  .pillars span {
    background: var(--ivory);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 2px 7px;
    font-size: 11.5px;
    color: var(--muted);
  }
  .pillars strong { color: var(--ink); }
  .filename-line { font-size: 11.5px; color: var(--muted); margin-bottom: 6px; word-break: break-all; }
  .meta-title { font-weight: 700; font-size: 14px; margin-bottom: 2px; }
  .meta-sub { font-size: 11.5px; color: var(--muted); margin-bottom: 6px; font-weight: 600; }
  .meta-text { margin: 0; color: #2D3025; font-size: 13px; }
  .license-bar {
    margin-top: 8px;
    padding-top: 8px;
    border-top: 1px dashed var(--border);
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    font-size: 11.5px;
    color: var(--muted);
  }
  .license-bar a { color: var(--oxblood); font-weight: 700; text-decoration: none; }
  .brief-panel {
    height: 100%;
    border-radius: 12px;
    padding: 16px;
    border: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 6px;
  }
  .brief-clinic { background: #FDF6F6; border-color: #E8C5CC; }
  .brief-acquire { background: #FBF9F2; border-color: #E3D6B5; }
  .brief-retain { background: #F2F7F4; border-color: #BDD8C8; }
  .brief-kicker { font-size: 11px; font-weight: 800; letter-spacing: 0.12em; color: var(--oxblood); }
  .brief-retain .brief-kicker { color: var(--forest); }
  .brief-title { font-family: Georgia, serif; font-size: 17px; font-weight: 700; }
  .brief-spec { margin: 4px 0 0; font-size: 12.5px; color: var(--ink); background: rgba(255,255,255,0.75); padding: 10px; border-radius: 8px; border: 1px solid var(--border); }
  .decision-row {
    margin-top: 14px;
    padding-top: 12px;
    border-top: 1px solid var(--sand);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .rec-suggestion { font-size: 12px; color: var(--muted); }
  .decision-btns { display: flex; flex-wrap: wrap; gap: 6px; }
  .dec-btn {
    padding: 6px 11px;
    font-size: 12px;
    font-weight: 700;
    border-radius: 7px;
    border: 1px solid var(--border);
    background: var(--ivory);
    color: var(--ink);
    cursor: pointer;
    transition: all 0.15s ease;
  }
  .dec-btn:hover { border-color: var(--ink); }
  .dec-btn.active { background: var(--oxblood); color: #fff; border-color: var(--oxblood); }
  .count-pill { font-size: 12px; color: var(--muted); font-weight: 600; }
</style>
</head>
<body>
<header>
  <div class="wrap">
    <div class="kicker">IDEMO SERBIA • PHASE 1B — BATCH 1 EDITORIAL REVIEW BOARD</div>
    <h1>Premium Photographic Curation &amp; Side-by-Side Approval</h1>
    <p class="lead">
      Actual visual evaluation of 57 high-impact visitor-facing Serbia assignments (46 deduplicated unique assets), benchmarked against Condé Nast Traveller, Aman Resorts, National Geographic Traveller, Relais &amp; Châteaux, and Monocle. Zero production assets or database records have been modified.
    </p>
    <div class="kpi-strip">
      <div class="kpi"><div class="v">${evaluations.length}</div><div class="l">Batch 1 Assignments (46 Unique)</div></div>
      <div class="kpi danger"><div class="v">${tierCounts.REPLACE}</div><div class="l">Replace (&lt;70 / 0/30 Fail)</div></div>
      <div class="kpi"><div class="v">${tierCounts.IMPROVE + tierCounts.VERIFY}</div><div class="l">Improve (${tierCounts.IMPROVE}) / Verify (${tierCounts.VERIFY})</div></div>
      <div class="kpi good"><div class="v">${tierCounts.EXCEPTIONAL + tierCounts.PREMIUM}</div><div class="l">Exceptional (${tierCounts.EXCEPTIONAL}) / Premium (${tierCounts.PREMIUM})</div></div>
      <div class="kpi good"><div class="v">${commonsReady}</div><div class="l">Verified Commons Ready</div></div>
      <div class="kpi"><div class="v">${clinicBriefs} / ${editorialBriefs}</div><div class="l">Clinic / Editorial Briefs</div></div>
    </div>
  </div>
</header>

<div class="toolbar">
  <div class="toolbar-inner">
    <div class="filters">
      <select id="fBucket" onchange="applyFilters()">
        <option value="ALL">All Batch 1 Buckets (57)</option>
        <option value="PRIORITY_17">Priority Mismatches (17)</option>
        <option value="REC_106_ROSOMACA">Rec 106 Rosomača Canyon (1)</option>
        <option value="MEDICAL_CLINICS">Medical Clinics (15)</option>
        <option value="WELCOME_HOME">Welcome &amp; Home (8)</option>
        <option value="SEASONAL">Seasonal Highlights (12)</option>
        <option value="KOVACICA_CROSSCHECK">Kovačica Cross-check (2)</option>
        <option value="BENCHMARK_REF">Visual Benchmarks (2)</option>
      </select>
      <select id="fTier" onchange="applyFilters()">
        <option value="ALL">All Editorial Tiers</option>
        <option value="REPLACE">REPLACE (&lt;70 / Auto-Fail)</option>
        <option value="IMPROVE">IMPROVE (70–79)</option>
        <option value="VERIFY">VERIFY (Provenance Check)</option>
        <option value="PREMIUM">PREMIUM (80–89)</option>
        <option value="EXCEPTIONAL">EXCEPTIONAL (90–100)</option>
      </select>
      <select id="fRType" onchange="applyFilters()">
        <option value="ALL">All Action Types</option>
        <option value="COMMONS_CANDIDATE">Verified Commons Replacement Ready</option>
        <option value="OFFICIAL_CLINIC_BRIEF">Official Clinic Acquisition Brief</option>
        <option value="ACQUISITION_BRIEF">Editorial Acquisition Brief</option>
        <option value="RETAIN_CURRENT">Retain / Benchmark</option>
      </select>
      <input type="search" id="fSearch" placeholder="Filter by ID, title, filename..." oninput="applyFilters()" />
      <span class="count-pill" id="visCount">Showing ${evaluations.length} of ${evaluations.length}</span>
    </div>
    <div class="actions">
      <a class="btn-outline" href="./batch1_scoring_register.csv" download="serbia_phase1b_batch1_scoring_register.csv">Download Scoring CSV</a>
      <button type="button" class="btn-primary" onclick="exportDecisions()">Export Creator Decisions (<span id="decCount">0</span>)</button>
    </div>
  </div>
</div>

<main class="wrap">
  <section class="summary-box">
    <div>
      <h2>4 Local Preview Presentation Fixes Applied</h2>
      <ul>
        <li><strong>Details Hero:</strong> Long titles move cleanly into the ivory sheet; short titles remain on hero with subtle bottom-only legibility scrim and zero button overlap.</li>
        <li><strong>Low-Signal Mode:</strong> Stable card dimensions preserved (no layout collapse on Uvac), single title in Details (duplicate removed), cached/loaded images kept visible.</li>
        <li><strong>Cultural Briefings:</strong> Internal IDs (<code>salas_capsule</code>, <code>rakija_capsule</code>, <code>tara_crossroads</code>) replaced with clean sequential editorial numbering.</li>
        <li><strong>Seasonal Highlights:</strong> Portrait card preserved; cluttered 8 truncated buttons refined to 2 clear featured highlights + discreet "All 8 highlights" modal.</li>
      </ul>
    </div>
    <div>
      <h2>Media Authority &amp; Precedence Proposal (Section 10)</h2>
      <ul>
        <li><strong>Reconciles Principle 36 (Supabase SSOT) &amp; Principle 40 (Human-Only Media):</strong> Persisted human-approved Supabase metadata takes precedence over static canonical fallback across reloads and devices.</li>
        <li><strong>Safeguard Preserved:</strong> Unapproved Supabase URLs or automated mutations are blocked by <code>CANONICAL_PRIMARY_MEDIA_MAP</code> and surface a <code>MediaIntegrityWarning</code>.</li>
        <li><strong>Full Rollback:</strong> Every approval stores <code>previousMediaRef</code>, <code>approvingHuman</code>, and timestamp.</li>
        <li>Read full architecture spec: <a href="./media_precedence_proposal.md" target="_blank">media_precedence_proposal.md ↗</a></li>
      </ul>
    </div>
  </section>

  <section id="cardsContainer">
    ${cardsHtml}
  </section>
</main>

<script>
  const decisions = JSON.parse(localStorage.getItem('idemo_phase1b_batch1_decisions') || '{}');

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

  function setDecision(id, val, btn) {
    if (decisions[id] === val) delete decisions[id];
    else decisions[id] = val;
    localStorage.setItem('idemo_phase1b_batch1_decisions', JSON.stringify(decisions));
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
      const ok =
        (b === 'ALL' || c.dataset.bucket === b) &&
        (t === 'ALL' || c.dataset.tier === t) &&
        (r === 'ALL' || c.dataset.rtype === r) &&
        (!q || c.dataset.search.includes(q));
      c.style.display = ok ? '' : 'none';
      if (ok) shown++;
    });
    document.getElementById('visCount').textContent = 'Showing ' + shown + ' of ' + cards.length;
  }

  function exportDecisions() {
    const payload = {
      phase: 'IDEMO Serbia Phase 1B — Batch 1',
      exportedAt: new Date().toISOString(),
      decisions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'idemo_serbia_phase1b_batch1_creator_decisions.json';
    a.click();
  }

  syncButtons();
</script>
</body>
</html>`;

  fs.writeFileSync(path.join(OUT_DIR, 'batch1_visual_editorial_review.html'), html, 'utf8');

  console.log('Generated Phase 1B Batch 1 deliverables successfully:');
  console.log(' - batch1_editorial_results.json:', evaluations.length, 'entries');
  console.log(' - batch1_scoring_register.csv:', csvRows.length - 1, 'rows');
  console.log(' - batch1_visual_editorial_review.html:', (Buffer.byteLength(html) / 1024).toFixed(1), 'KB');
  console.log('Summary:', JSON.stringify(jsonOutput.totals, null, 2));
}

main();
