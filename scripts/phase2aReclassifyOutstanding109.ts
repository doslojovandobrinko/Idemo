import fs from 'fs';
import path from 'path';

/**
 * PHASE 2A — RECLASSIFY 109 OUTSTANDING SERBIA ITEMS + FIRST 10 HIGH-PRIORITY CLASS A CANDIDATES
 *
 * Strictly read-only with respect to production code & database.
 * Reuses verified Phase 1B/1C audit registers ONLY.
 * Outputs:
 *   1. docs/audits/phase2a/phase2a_109_reclassification.json
 *   2. docs/audits/phase2a/phase2a_109_reclassification.csv
 *   3. docs/audits/phase2a/phase2a_batch1_10_candidates_review.html
 */

type ProductionClass = 'A' | 'B' | 'C' | 'D' | 'E';
type ProvenanceType = 'ai_generated' | 'enhanced' | 'illustrative' | 'original';
type PriorityLevel = 'P1-CRITICAL' | 'P2-HIGH' | 'P3-MEDIUM';

const CLASS_LABELS: Record<ProductionClass, string> = {
  A: 'A. Reference-based hyperrealistic generation',
  B: 'B. Authentic photography with enhancement',
  C: 'C. Original editorial illustration',
  D: 'D. Official provider photography required',
  E: 'E. Original commissioned photography essential',
};

const CLASS_PROVENANCE: Record<ProductionClass, ProvenanceType> = {
  A: 'ai_generated',
  B: 'enhanced',
  C: 'illustrative',
  D: 'original',
  E: 'original',
};

const SUPABASE_BUCKET_BASE =
  'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets';

interface RawCsvRow {
  Batch: string;
  Priority_Band: string;
  Final_Disposition: string;
  Creator_Decision: string;
  ID: string;
  Title: string;
  Surface: string;
  Category: string;
  Filename: string;
  Dimensions: string;
  Aspect_Ratio: string;
  Total_Score_100: string;
  Proposed_Solution: string;
  Visual_Critique: string;
  Brief_Spec: string;
}

interface ItemPolicyOverride {
  productionClass: ProductionClass;
  priority: PriorityLevel;
  requiredReferences: string;
  referencePreviewUrl: string;
  referenceSecondaryUrl?: string;
  referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO' | 'STYLIZED_LEGACY_NEEDS_REAL_REF' | 'PROVIDER_KIT_REQUIRED' | 'ON_LOCATION_SHOOT_REQUIRED' | 'CONCEPTUAL_ILLUSTRATION';
  authenticityConstraints: string;
  recommendedComposition: string;
  requiredAspectRatio?: string;
  batch1Rank?: number;
  batch1Brief?: {
    editorialObjective: string;
    lightingAndAtmosphere: string;
    cameraAndLens: string;
    mobileSafeZone: string;
    prohibitedAlterations: string[];
  };
}

function cleanText(s: string): string {
  return (s || '')
    .replace(/VrnjaÄŤka/g, 'Vrnjačka')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseCSV(text: string): RawCsvRow[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        inQ = false;
      } else {
        field += c;
      }
    } else {
      if (c === '"') inQ = true;
      else if (c === ',') {
        row.push(field);
        field = '';
      } else if (c === '\n') {
        row.push(field.replace(/\r$/, ''));
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += c;
      }
    }
  }
  if (field.length || row.length) {
    row.push(field.replace(/\r$/, ''));
    rows.push(row);
  }
  const headers = rows[0];
  return rows.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => {
      obj[h] = cleanText(r[i] || '');
    });
    return obj as unknown as RawCsvRow;
  });
}

function defaultAspectRatio(surface: string, id: string): string {
  if (surface.includes('Seasonal')) return '16:9 (1920x1080)';
  if (id.includes('(Hero)') || surface === 'Welcome / Home') return '16:9 (1920x1080)';
  if (id.includes('(Gallery')) return '16:10 (1600x1000)';
  return '4:3 (1600x1200)';
}

function assetUrl(filename: string): string {
  if (filename.startsWith('/') || filename.startsWith('http')) return filename;
  return `${SUPABASE_BUCKET_BASE}/${filename}`;
}

/**
 * Explicit, individualized editorial policy classification for all 109 outstanding Serbia items.
 * Zero generic fallbacks — every single ID is deliberately classified.
 */
const ITEM_POLICIES: Record<string, ItemPolicyOverride> = {
  // =========================================================================
  // BATCH 1 — FIRST 10 HIGH-PRIORITY CLASS A CANDIDATES (ALL VERIFIED REAL PHOTO REFS)
  // =========================================================================
  '104': {
    productionClass: 'A',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Authorized IDEMO photo: vratna_natural_bridges.jpg (CC BY-SA 4.0, 2736x3648 portrait)',
    referencePreviewUrl: assetUrl('vratna_natural_bridges.jpg'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Preserve the exact limestone arch proportions, jagged karst overhang, forested gorge walls, and shallow stony Vratna stream bed from vratna_natural_bridges.jpg. No invented waterfalls, extra stone arches, artificial boardwalks, or exaggerated canyon depth.',
    recommendedComposition:
      'Horizontal 4:3 low-angle canyon perspective looking through the great natural limestone arch with dappled beech-forest light filtering onto wet travertine boulders; centered focal arch inside mobile 65% safe zone.',
    requiredAspectRatio: '4:3 (1600x1200)',
    batch1Rank: 1,
    batch1Brief: {
      editorialObjective:
        'Convert the vertical portrait reference of Vratna’s natural karst stone gate into a serene, Condé Nast Traveller horizontal editorial photograph that reveals the canyon scale without distorting the true arch geometry.',
      lightingAndAtmosphere:
        'Soft late-morning forest sunbeams breaking through canopy mist; crisp natural contrast between cool limestone shadows and warm moss/beech foliage.',
      cameraAndLens: '35mm full-frame editorial lens, f/5.6, natural depth of field, documentary film grain, true-to-life greens and pale karst stone.',
      mobileSafeZone: 'Primary limestone arch centered horizontally with generous side canyon rock walls so both 16:12.2 Home cards and 38vh Detail heroes frame the opening cleanly.',
      prohibitedAlterations: [
        'Do not invent additional stone bridges or second arches',
        'Do not turn the shallow Vratna stream into a turquoise alpine river or waterfall',
        'Do not add wooden bridges, railings, or synthetic hikers',
      ],
    },
  },
  '123': {
    productionClass: 'A',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Authorized IDEMO photo: novi_pazar_bazaar.jpg (CC BY-SA 3.0, 2736x3648 portrait)',
    referencePreviewUrl: assetUrl('novi_pazar_bazaar.jpg'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Preserve authentic Novi Pazar Stara Čaršija Ottoman low-rise timber-and-plaster shopfronts, red clay roof tiles, stone cobbles, and single slender stone minaret silhouette. Do not invent Istanbul-scale grand mosque domes or fake Middle Eastern bazaar canopies.',
    recommendedComposition:
      'Horizontal 4:3 street-level editorial perspective curving down the historic cobbled bazaar toward the stone minaret in warm golden-hour sidelight, calm authentic human presence at natural distance.',
    requiredAspectRatio: '4:3 (1600x1200)',
    batch1Rank: 2,
    batch1Brief: {
      editorialObjective:
        'Resolve the severe portrait cropping defect of Novi Pazar’s historic bazaar by creating an atmospheric, deeply authentic horizontal editorial frame capturing the Ottoman-Balkan architectural texture of Stara Čaršija.',
      lightingAndAtmosphere:
        'Late afternoon golden hour casting long warm shadows across cobblestones, weathered terracotta roofs, and pale plaster walls.',
      cameraAndLens: '50mm documentary street lens, f/4, understated warm-neutral color grading, subtle natural shadow depth.',
      mobileSafeZone: 'Cobbled street leading line and historic timber shopfronts anchored in the middle third; upper minaret spire clear of title overlays.',
      prohibitedAlterations: [
        'Do not invent monumental Ottoman domes or multi-minaret imperial mosques',
        'Do not fabricate Moroccan/Levantine hanging brass lamps or carpet stalls',
        'Do not introduce artificial neon signage or modern plastic clutter',
      ],
    },
  },
  '138': {
    productionClass: 'A',
    priority: 'P1-CRITICAL',
    requiredReferences:
      'Authorized IDEMO photo: prokuplje_toplica_hisar.jpg (CC BY-SA 4.0, 4496x3000 landscape) + sumadija_wine_route_1778845927893.webp (regional vineyard context)',
    referencePreviewUrl: assetUrl('prokuplje_toplica_hisar.jpg'),
    referenceSecondaryUrl: assetUrl('sumadija_wine_route_1778845927893.webp'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Anchor rolling southern Serbian Toplica hillsides and deciduous woodland tones to prokuplje_toplica_hisar.jpg. Show indigenous Prokupac dark-skinned grape rows and modest stone/wood tasting table without inventing Tuscan cypress alleys or French châteaux.',
    recommendedComposition:
      'Horizontal 4:3 foreground-to-horizon editorial frame: two crystal glasses of deep ruby Prokupac wine on a weathered oak barrel/stone terrace overlooking authentic sunlit Toplica hillside vines.',
    requiredAspectRatio: '4:3 (1600x1200)',
    batch1Rank: 3,
    batch1Brief: {
      editorialObjective:
        'Replace the off-subject town panorama (score 32/100) with a luxury wine-travel editorial photograph celebrating Serbia’s indigenous Prokupac grape in its authentic Toplica terroir.',
      lightingAndAtmosphere:
        'Early autumn golden hour (harvest season), warm low sun illuminating vine leaves, subtle haze over distant Toplica hills.',
      cameraAndLens: '50mm medium-format editorial look, f/2.8 natural bokeh separating foreground Prokupac wine & grape clusters from sunlit terraced rows.',
      mobileSafeZone: 'Oak table and wine glasses placed in lower-center focal third so top 25% holds open hillside & warm sky without clashing with badges.',
      prohibitedAlterations: [
        'Do not insert Tuscan cypresses, Napa mansions, or French château towers',
        'Do not place readable fictional winery labels on bottles',
        'Do not invent dramatic alpine mountain peaks behind Toplica',
      ],
    },
  },
  '139': {
    productionClass: 'A',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Authorized IDEMO photo: donja_lokosnica_peppers.jpg (CC BY-SA 4.0, 1024x763 authentic village walls)',
    referencePreviewUrl: assetUrl('donja_lokosnica_peppers.jpg'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Preserve the unmistakable visual signature of Donja Lokošnica: dense vertical curtains of sun-drying crimson elongated Nizača/Lokošnička peppers hung beneath wooden eaves on modest rural southern Serbian plaster/brick houses. Zero artificial studio gloss or staged folk costumes.',
    recommendedComposition:
      'Horizontal 4:3 architectural detail-and-lane editorial composition showcasing a sun-drenched village house facade completely draped in crimson pepper strings receding down a quiet country lane.',
    requiredAspectRatio: '4:3 (1600x1200)',
    batch1Rank: 4,
    batch1Brief: {
      editorialObjective:
        'Elevate the low-resolution 1024x763 village snapshot into a National Geographic Traveller-grade autumn documentary photograph of Serbia’s legendary red-pepper village.',
      lightingAndAtmosphere:
        'Crisp September late-afternoon directional sunlight making the glossy dried crimson pepper skins glow naturally against matte lime-washed plaster and weathered timber.',
      cameraAndLens: '35mm editorial documentary lens, f/5.6 for crisp texture across pepper rows, authentic filmic reds (never oversaturated neon).',
      mobileSafeZone: 'Primary pepper-curtain facade fills center 70% with natural depth leading right; rich visual clarity even at small card scale.',
      prohibitedAlterations: [
        'Do not alter house architecture into Mediterranean villas or Austrian chalets',
        'Do not substitute round bell peppers or chili flakes for authentic elongated Serbian Nizača peppers',
        'Do not add artificial festival bunting or tourist crowds',
      ],
    },
  },
  '132': {
    productionClass: 'A',
    priority: 'P1-CRITICAL',
    requiredReferences:
      'Authorized IDEMO photo: rajacke_pimnice.jpg (CC BY-SA 4.0 authentic stone cellars) + rajacke_pimnice_village_1778843436699.webp',
    referencePreviewUrl: assetUrl('rajacke_pimnice.jpg'),
    referenceSecondaryUrl: assetUrl('rajacke_pimnice_village_1778843436699.webp'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Preserve the exact 18th–19th-century carved Negotin sandstone masonry, weathered timber double cellar doors, stone steps, clay-tiled roofs, and narrow cobbled alleys shown in rajacke_pimnice.jpg. No invented medieval castles, modern wine bars, or string-light clichés.',
    recommendedComposition:
      'Horizontal 4:3 twilight editorial street perspective along the curved stone cellar alley at blue hour, warm candle/lantern glow spilling gently from one half-open wooden cellar doorway.',
    requiredAspectRatio: '4:3 (1600x1200)',
    batch1Rank: 5,
    batch1Brief: {
      editorialObjective:
        'Replace the stylized legacy render with an atmospheric blue-hour Relais & Châteaux-grade photograph capturing the haunting stone wine-village stillness of Rajačke Pimnice at dusk.',
      lightingAndAtmosphere:
        'Deep indigo twilight sky balanced with understated warm amber tungsten/candlelight from a single open cellar entrance illuminating dressed limestone.',
      cameraAndLens: '35mm full-frame low-light editorial lens, f/4, natural dynamic range, tactile limestone & aged oak grain.',
      mobileSafeZone: 'Curved stone lane and glowing cellar threshold positioned in center-lower focal zone; clean twilight sky in upper frame.',
      prohibitedAlterations: [
        'Do not add fairy lights, modern bistro umbrellas, or fabricated stone towers',
        'Do not replace authentic dressed Negotin sandstone blocks with smooth stucco',
        'Do not invent panoramic vineyards inside the tightly packed cellar alley',
      ],
    },
  },
  '151': {
    productionClass: 'A',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Authorized IDEMO photo: nebojsa_tower_belgrade_fortress.webp (CC0, 1920x1440 authentic fortress tower)',
    referencePreviewUrl: assetUrl('nebojsa_tower_belgrade_fortress.webp'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Preserve the exact octagonal medieval limestone body, conical red-tiled roof, window openings, and adjacent Kalemegdan Lower Town ramparts of Nebojša Tower from nebojsa_tower_belgrade_fortress.webp. Zero invented extra turrets, moats, or skyline skyscrapers behind it.',
    recommendedComposition:
      'Horizontal 4:3 architectural waterfront composition from the Lower Town Danube promenade at golden hour, crisp limestone relief, calm river atmosphere, zero parked cars or modern barriers.',
    requiredAspectRatio: '4:3 (1600x1200)',
    batch1Rank: 6,
    batch1Brief: {
      editorialObjective:
        'Transform the flat midday archival snapshot (score 65/100) into a luminous golden-hour architectural editorial photograph of Belgrade’s iconic 15th-century riverside cannon tower.',
      lightingAndAtmosphere:
        'Low western golden-hour light grazing the octagonal limestone masonry and warm clay roof tiles against a calm pale-blue late-day sky.',
      cameraAndLens: '40mm architectural shift lens (verticals strictly straight), f/8, crisp stone detail, understated natural contrast.',
      mobileSafeZone: 'Octagonal tower anchored slightly right-of-center within the central 65% focal zone with breathing room above the roof apex.',
      prohibitedAlterations: [
        'Do not alter the octagonal plan, roof pitch, or window count of Nebojša Tower',
        'Do not add invented bridges, dramatic cliffs, or extra fortress towers',
        'Do not place fictional boats or artificial dramatic storm clouds',
      ],
    },
  },
  '115': {
    productionClass: 'A',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Authorized IDEMO photo: maglic_fortress_ibar_river.webp (CC BY-SA 3.0, 1920x1443 authentic silhouette)',
    referencePreviewUrl: assetUrl('maglic_fortress_ibar_river.webp'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Preserve Maglič’s exact seven rectangular stone towers, crenellated curtain wall, steep rocky hill crest, and the real bend of the Ibar River gorge below from maglic_fortress_ibar_river.webp. Never add fairytale spires, unbroken roofs, or snow-capped alpine peaks.',
    recommendedComposition:
      'Horizontal 4:3 elevated valley perspective showing Maglič Fortress crowning its green rocky promontory above morning river mist rising off the Ibar Gorge.',
    requiredAspectRatio: '4:3 (1600x1200)',
    batch1Rank: 7,
    batch1Brief: {
      editorialObjective:
        'Elevate the harsh-light reference photograph of Maglič Fortress into an atmospheric, timeless National Geographic Traveller landscape revealing why it is called the Fortress in the Mist.',
      lightingAndAtmosphere:
        'Early sunrise breaking through delicate valley mist over the Ibar River, warm first light striking the medieval stone ramparts while gorge slopes stay cool and layered.',
      cameraAndLens: '70mm telephoto landscape compression, f/8, natural atmospheric perspective, muted earthy greens and limestone greys.',
      mobileSafeZone: 'Fortress citadel centered on the upper-middle ridge line with the Ibar valley sweeping beneath, safe for both 4:3 card and Detail hero crops.',
      prohibitedAlterations: [
        'Do not invent pitched fairytale roofs, banners, or extra castle towers',
        'Do not alter the Ibar River course or add alpine glaciers',
        'Do not fabricate medieval knights or modern suspension bridges',
      ],
    },
  },
  '131': {
    productionClass: 'A',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Authorized IDEMO photo: kragujevac_milos_konak.jpg (800x600 authentic Kragujevac heritage architecture)',
    referencePreviewUrl: assetUrl('kragujevac_milos_konak.jpg'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Preserve authentic 19th-century Serbian princely & industrial-heritage Kragujevac architectural language (Milošev Venac / Knežev Arsenal red-brick & pale stone proportions) anchored to kragujevac_milos_konak.jpg. No invented futuristic towers or Western European factory skylines.',
    recommendedComposition:
      'Horizontal 4:3 architectural editorial photograph framing the historic Kragujevac heritage building and courtyard trees in crisp morning light with clean straight verticals and zero parked cars.',
    requiredAspectRatio: '4:3 (1600x1200)',
    batch1Rank: 8,
    batch1Brief: {
      editorialObjective:
        'Upgrade the tiny, soft 800x600 legacy photo (score 54/100) into a sharp, dignified architectural photograph celebrating Kragujevac as the birthplace of modern Serbian statehood and industry.',
      lightingAndAtmosphere:
        'Clear morning architectural sunlight at 35° angle revealing timber eaves, plaster cornices, stone plinths, and autumn/spring courtyard greenery.',
      cameraAndLens: '35mm tilt-shift architectural lens, f/8, museum-grade tonal balance, crisp detail without HDR artifacts.',
      mobileSafeZone: 'Primary historic facade balanced symmetrically within central 70% frame; sky margin above roofline for clean card typography.',
      prohibitedAlterations: [
        'Do not invent extra floors, clock towers, or unrelated neo-classical columns',
        'Do not fabricate heavy industrial smokestacks or modern skyscrapers behind the konak',
        'Do not add modern billboards or synthetic crowds',
      ],
    },
  },
  'WW-01': {
    productionClass: 'A',
    priority: 'P1-CRITICAL',
    requiredReferences:
      'Authorized IDEMO photos: gradac_river_canyon.jpg (3072x2304) + Phase 1C Track A /media/serbia-curated/rs_108_the_clear_river_escape_gradac_river_.webp (1600x1113)',
    referencePreviewUrl: assetUrl('gradac_river_canyon.jpg'),
    referenceSecondaryUrl: '/media/serbia-curated/rs_108_the_clear_river_escape_gradac_river_.webp',
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Preserve the unmistakable shallow crystal-clear emerald limestone river bed, pale karst pebbles, overhanging alder/beech woodland, and narrow canyon banks of the Gradac River near Valjevo. Keep fly-fishing subject understated and natural — no dramatic Montana mountain ranges.',
    recommendedComposition:
      'Horizontal 4:3 documentary outdoor-editorial wide-medium shot of a solitary fly-fisher wading knee-deep in the clear Gradac riffle, casting softly through morning river mist beneath overhanging forest trees.',
    requiredAspectRatio: '4:3 (1600x1200)',
    batch1Rank: 9,
    batch1Brief: {
      editorialObjective:
        'Transform the static empty-river snapshot (score 56/100, previously marked for commissioned shoot) into an evocative outdoor-editorial story photograph showcasing Serbia’s premier catch-and-release trout river.',
      lightingAndAtmosphere:
        'Soft dawn light filtering diagonally through riverside trees, faint mist hovering over cool emerald karst water, natural sparkles on shallow riffles.',
      cameraAndLens: '50mm documentary outdoor lens, f/4, polarizing filter look showing submerged limestone pebbles through clear water, natural earth & olive tones.',
      mobileSafeZone: 'Fly-fisher positioned cleanly at lower-left rule-of-thirds intersection with clear river bend sweeping into center frame.',
      prohibitedAlterations: [
        'Do not replace Gradac’s intimate beech-shaded karst gorge with wide Rocky Mountain valleys',
        'Do not depict oversized leaping trout or commercial branded fishing gear',
        'Do not add invented lodges or dams on the riverbanks',
      ],
    },
  },
  'EC-001 (Hero)': {
    productionClass: 'A',
    priority: 'P1-CRITICAL',
    requiredReferences:
      'Authorized IDEMO Phase 1C Track A photo: /media/serbia-curated/rs_ec_001_gallery_1_serbia_s_role_in_global_diplomacy_du.webp (CC BY 2.0, Palata Srbija 1600x1067)',
    referencePreviewUrl: '/media/serbia-curated/rs_ec_001_gallery_1_serbia_s_role_in_global_diplomacy_du.webp',
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Strictly preserve the authentic modernist white-marble colonnade, ceremonial entrance canopy, rhythmic window bays, and symmetrical H-wing proportions of Palata Srbija (Palace of Serbia, New Belgrade) from rs_ec_001_gallery_1. Zero invented statues, altered facade geometry, or fictional flags.',
    recommendedComposition:
      'Widescreen 16:9 monumental architectural editorial hero shot along the stately ceremonial esplanade of Palata Srbija at crisp late-afternoon light, generous dark-toned foreground/sky balance for Editorial Collection hero readability.',
    requiredAspectRatio: '16:9 (1920x1080)',
    batch1Rank: 10,
    batch1Brief: {
      editorialObjective:
        'Eliminate the mis-assigned Bitef Theatre image on the flagship Global Diplomacy Editorial Collection Hero (score 51/100) with a museum-quality architectural photograph of Palata Srbija — the authentic landmark of Yugoslavia’s 20th-century diplomacy.',
      lightingAndAtmosphere:
        'Crisp late-afternoon architectural sun raking across the Brač white limestone facade and geometric modernist colonnade against a deep calm twilight-blue sky.',
      cameraAndLens: '28mm architectural perspective-control lens, f/8, razor-sharp stone geometry, understated editorial contrast matching Monocle / Wallpaper* architecture features.',
      mobileSafeZone: 'Central ceremonial entrance & colonnade framed in the middle 60% horizontally, leaving calm clean lower-left contrast zone for collection title display.',
      prohibitedAlterations: [
        'Do not alter the modernist colonnade count, window rhythm, or flat roofline of Palata Srbija',
        'Do not invent neo-classical pediments, domes, or fictional national flags',
        'Do not add modern Belgrade skyline towers that do not exist along this sightline',
      ],
    },
  },

  // =========================================================================
  // REMAINING CLASS A — REFERENCE-BASED HYPERREALISTIC GENERATION (BATCH 2+)
  // =========================================================================
  '141': {
    productionClass: 'A',
    priority: 'P1-CRITICAL',
    requiredReferences:
      'Existing IDEMO refs: pirot_gastronomy_cheese_1778845871088.webp + stara_planina_landscape_1778843454764.webp; supplement with 1 verified Pešter Plateau / Sjenica pastoral landscape reference before generation',
    referencePreviewUrl: assetUrl('pirot_gastronomy_cheese_1778845871088.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Depict authentic Sjenica white brined sheep cheese (Sjenički sir), fresh heljdopita (buckwheat pie), kajmak, and sour milk on a humble wooden highland porch overlooking wide treeless undulating Pešter steppe — never alpine peaks or Pirot-labeled pottery.',
    recommendedComposition:
      'Horizontal 4:3 morning table-to-horizon editorial frame: authentic highland breakfast in crisp morning sun overlooking rolling Pešter pastures.',
  },
  'G-10': {
    productionClass: 'A',
    priority: 'P1-CRITICAL',
    requiredReferences:
      'Existing IDEMO ref: pirot_gastronomy_cheese_1778845871088.webp; pair with verified Sjenica/Pešter highland dairy meadow reference before Batch 2 generation',
    referencePreviewUrl: assetUrl('pirot_gastronomy_cheese_1778845871088.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Show authentic Pešter Plateau wooden dairy craft (white brined cheese wheels, wooden tubs, highland pastures) distinct from ID 141. No industrial stainless dairy machinery or Swiss chalet aesthetics.',
    recommendedComposition:
      'Horizontal 4:3 intimate documentary culinary close-medium shot of artisan sheep cheese curing on clean wooden boards beside a sunlit stone dairy window.',
  },
  '110': {
    productionClass: 'A',
    priority: 'P1-CRITICAL',
    requiredReferences:
      'Authorized IDEMO refs: ovcar_kablar_gorge_monastery_1778844065335.webp + via_ferrata_kablar_climb_1778848271890.webp; confirm exact West Morava meander curvature from verified Kablar summit photo',
    referencePreviewUrl: assetUrl('ovcar_kablar_gorge_monastery_1778844065335.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Strictly preserve the true S-curve horseshoe meanders of the West Morava River seen from Kablar summit (distinct from Uvac Canyon). No rock-climbing hardware (distinct from Via Ferrata), no invented glass skywalks unless verified.',
    recommendedComposition:
      'Horizontal 4:3 elevated summit vantage framing the forested limestone ridge overlooking the gleaming West Morava meanders in early morning valley mist.',
  },
  '111': {
    productionClass: 'A',
    priority: 'P1-CRITICAL',
    requiredReferences:
      'Existing IDEMO refs: tara_national_park_forest_1778843961956.webp + divcibare_pine_forest_1778845837560.webp; pair with verified Golija Biosphere beech-spruce meadow photo before generation',
    referencePreviewUrl: assetUrl('tara_national_park_forest_1778843961956.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Represent Golija UNESCO Biosphere Reserve’s distinctive dense beech-and-spruce highland ridges and quiet mountain meadows — visually distinct from Tara National Park canyons and Banjska Stena cliffs.',
    recommendedComposition:
      'Horizontal 4:3 serene atmospheric mountain-forest composition: layered misty beech & spruce ridges opening onto a quiet grassy Golija clearing at dawn.',
  },
  'F1-10': {
    productionClass: 'A',
    priority: 'P2-HIGH',
    requiredReferences: 'Authorized IDEMO photo: povlen_three_peaks.webp (CC BY-SA 4.0, 1000x667 authentic Povlen ridge)',
    referencePreviewUrl: assetUrl('povlen_three_peaks.webp'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Preserve the gentle rounded grassy karst domes of Mali, Srednji, and Veliki Povlen and sparse birch/pine tree line from povlen_three_peaks.webp. Never sharpen peaks into Dolomite spires.',
    recommendedComposition:
      'Horizontal 4:3 ridge-trail editorial landscape looking across the rolling highland trail of Povlen under crisp golden late-afternoon skies.',
  },
  '130': {
    productionClass: 'A',
    priority: 'P1-CRITICAL',
    requiredReferences:
      'Authorized IDEMO Track A ref: /media/serbia-curated/rs_ec_001_gallery_1_serbia_s_role_in_global_diplomacy_du.webp + verified Genex Tower / New Belgrade Block 23 architectural reference',
    referencePreviewUrl: '/media/serbia-curated/rs_ec_001_gallery_1_serbia_s_role_in_global_diplomacy_du.webp',
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Strictly reproduce authentic Yugoslav modernist / brutalist geometry of New Belgrade (Palata Srbija, Genex Western City Gate, or Museum of Contemporary Art Ušće) without inventing sci-fi megastructures or altering iconic silhouettes.',
    recommendedComposition:
      'Horizontal 4:3 crisp architectural perspective highlighting raw concrete geometry, rhythmic modernist facades, and clean daylight shadow lines.',
  },
  '143': {
    productionClass: 'A',
    priority: 'P1-CRITICAL',
    requiredReferences:
      'Existing IDEMO ref: belgrade_design_district_1778845854594.webp + verified Dorćol / Kosančićev Venac / Savamala architectural streetscape reference',
    referencePreviewUrl: assetUrl('belgrade_design_district_1778845854594.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Capture authentic Belgrade layered architectural heritage (interwar Belgrade modernism meeting 19th-century Dorćol facades) without inventing Parisian Haussmann boulevards or fictional signage.',
    recommendedComposition:
      'Horizontal 4:3 editorial architectural street study with crisp diagonal afternoon sunlight across heritage facades and understated contemporary design details.',
  },
  'EC-002 (Hero)': {
    productionClass: 'A',
    priority: 'P1-CRITICAL',
    requiredReferences:
      'Authorized IDEMO Track A ref: /media/serbia-curated/rs_ec_001_gallery_1_serbia_s_role_in_global_diplomacy_du.webp (Palata Srbija — 1961 NAM Summit venue) + verified Sava Centar / Museum of Yugoslavia reference',
    referencePreviewUrl: '/media/serbia-curated/rs_ec_001_gallery_1_serbia_s_role_in_global_diplomacy_du.webp',
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Depict authentic Belgrade 1961 Non-Aligned Movement architectural heritage (Museum of Yugoslavia / Palata Srbija modernist exterior terrace, distinct angle from EC-001 Hero). No fictional monuments or invented diplomatic flags.',
    recommendedComposition:
      'Widescreen 16:9 architectural editorial hero framing minimalist mid-century limestone geometry and serene park promenade at golden hour.',
  },
  'EC-002 (Gallery #1)': {
    productionClass: 'A',
    priority: 'P2-HIGH',
    requiredReferences:
      'Authorized IDEMO Track A ref: /media/serbia-curated/rs_ec_001_gallery_1_serbia_s_role_in_global_diplomacy_du.webp (distinct colonnade detail angle)',
    referencePreviewUrl: '/media/serbia-curated/rs_ec_001_gallery_1_serbia_s_role_in_global_diplomacy_du.webp',
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Replace off-subject Silosi nightlife image (score 45/100) with authentic mid-century Yugoslav civic modernist architectural detail (marble colonnade & geometric brise-soleil). Zero fabricated archival photos of real statesmen.',
    recommendedComposition:
      'Horizontal 16:10 tight architectural rhythm study of modernist white stone columns and geometric light shadows.',
  },
  '25': {
    productionClass: 'A',
    priority: 'P2-HIGH',
    requiredReferences: 'Authorized IDEMO photo: rajacke_pimnice.jpg (CC BY-SA 4.0) — distinct daylight architectural angle from ID 132 dusk scene',
    referencePreviewUrl: assetUrl('rajacke_pimnice.jpg'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Preserve authentic Negotin sandstone masonry, weathered oak doors, and narrow cobbled wine-cellar alleys from rajacke_pimnice.jpg; capture crisp golden daytime atmosphere distinct from ID 132.',
    recommendedComposition:
      'Horizontal 4:3 sunlit architectural alley perspective showing carved stone archways and terracotta roofs of Rajačke Pimnice.',
  },
  'EC-008 (Gallery #2)': {
    productionClass: 'A',
    priority: 'P3-MEDIUM',
    requiredReferences: 'Authorized IDEMO photo: rajacke_pimnice.jpg (CC BY-SA 4.0) — editorial detail frame of stone cellar doorway & harvest vines',
    referencePreviewUrl: assetUrl('rajacke_pimnice.jpg'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Preserve exact dressed sandstone cellar masonry and antique iron door hardware of Rajačke Pimnice without duplicating ID 132 or ID 25.',
    recommendedComposition:
      'Horizontal 16:10 tactile editorial vignette of a weathered timber wine-cellar door framed by carved Negotin stone and autumn vine leaves.',
  },
  '128': {
    productionClass: 'A',
    priority: 'P2-HIGH',
    requiredReferences:
      'Existing IDEMO ref: fruska_gora_monastery_vineyard_1778842911981.webp + verified Krušedol or Novo Hopovo monastery photo reference before generation',
    referencePreviewUrl: assetUrl('fruska_gora_monastery_vineyard_1778842911981.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Strictly preserve authentic Fruška Gora Morava-Baroque bell-tower and brick-and-plaster monastery proportions (e.g., Krušedol / Novo Hopovo) nestled in wooded Srem hills — no invented onion domes or alpine cliffs.',
    recommendedComposition:
      'Horizontal 4:3 serene approach through linden trees toward the warm ochre-and-brick monastery belfry in soft morning sunlight.',
  },
  '21': {
    productionClass: 'A',
    priority: 'P2-HIGH',
    requiredReferences:
      'Existing IDEMO ref: fruska_gora_monastery_vineyard_1778842911981.webp + verified Fruška Gora National Park rolling wooded slopes & vineyard terrace reference',
    referencePreviewUrl: assetUrl('fruska_gora_monastery_vineyard_1778842911981.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Depict Fruška Gora’s signature gentle Pannonian island-mountain silhouette: linden forests descending into sunlit Srem vineyards — distinct from ID 128 monastery focus.',
    recommendedComposition:
      'Horizontal 4:3 sweeping late-afternoon hillside landscape across sunlit Srem vineyards toward wooded Fruška Gora ridges.',
  },
  'EC-006 (Gallery #2)': {
    productionClass: 'A',
    priority: 'P3-MEDIUM',
    requiredReferences:
      'Existing IDEMO ref: fruska_gora_monastery_vineyard_1778842911981.webp + verified Serbian Orthodox monastery courtyard stone cloister reference',
    referencePreviewUrl: assetUrl('fruska_gora_monastery_vineyard_1778842911981.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Quiet contemplative monastery courtyard stonework, cypress/linden shade, and authentic Serbian church masonry without duplicating ID 128 or inventing fictional frescoes.',
    recommendedComposition:
      'Horizontal 16:10 peaceful cloister archway framing warm afternoon light across flagstone courtyard and heritage timber eaves.',
  },
  '76': {
    productionClass: 'A',
    priority: 'P2-HIGH',
    requiredReferences:
      'Existing IDEMO ref: drina_soft_rafting_river_1778848188991.webp + verified Drina River emerald valley / Bajina Bašta riverside reference',
    referencePreviewUrl: assetUrl('drina_soft_rafting_river_1778848188991.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Preserve the broad, tranquil emerald-green Drina River channel, modest wooden riverside lodges, and wooded Tara foothills — distinct from whitewater Tara Canyon rafting (ID 85).',
    recommendedComposition:
      'Horizontal 4:3 calm morning river scene with a wooden drifting boat gliding past mist-veiled forested banks and understated timber riverside deck.',
  },
  'EC-009 (Gallery #1)': {
    productionClass: 'A',
    priority: 'P3-MEDIUM',
    requiredReferences:
      'Existing IDEMO ref: drina_soft_rafting_river_1778848188991.webp + verified Drina River gorge scenic bend reference',
    referencePreviewUrl: assetUrl('drina_soft_rafting_river_1778848188991.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Authentic Drina valley river serenity with accurate deciduous/conifer Balkan flora; distinct framing from ID 76 and Track A Gradac EC-009 Hero.',
    recommendedComposition:
      'Horizontal 16:10 elevated riverside vantage overlooking still emerald Drina waters reflecting golden hillside trees.',
  },
  'WW-03': {
    productionClass: 'A',
    priority: 'P1-CRITICAL',
    requiredReferences:
      'Existing IDEMO ref: drina_soft_rafting_river_1778848188991.webp + verified Bajina Bašta / Perućac Drina pebble-bar angling reference',
    referencePreviewUrl: assetUrl('drina_soft_rafting_river_1778848188991.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Show authentic autumn/winter-mist Drina River pebble bank near Bajina Bašta with a solitary traditional angler (mladica / Danube salmon heritage) — no cartoon jumping fish or tourist rafts.',
    recommendedComposition:
      'Horizontal 4:3 moody dawn editorial landscape of a lone angler casting from a pale limestone shingle bar into deep emerald Drina current.',
  },
  'FT-01': {
    productionClass: 'A',
    priority: 'P2-HIGH',
    requiredReferences:
      'Existing IDEMO ref: zasavica_reserve_1778841114905.webp + verified Karađorđevo Danube backwater & Lipizzaner stud-farm paddock reference',
    referencePreviewUrl: assetUrl('zasavica_reserve_1778841114905.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Preserve authentic Vojvodina Danube alluvial willow/oak wetlands and historic Karađorđevo white-fenced estate pastures — no invented European palaces or tropical wetlands.',
    recommendedComposition:
      'Horizontal 4:3 misty golden-hour frame of tranquil Danube alluvial marsh channels framed by old willows and heritage pasture line.',
  },
  'FT-02': {
    productionClass: 'A',
    priority: 'P2-HIGH',
    requiredReferences:
      'Existing IDEMO ref: fruska_gora_monastery_vineyard_1778842911981.webp + verified Bosut / Morović centuries-old Slavonian oak forest reference',
    referencePreviewUrl: assetUrl('fruska_gora_monastery_vineyard_1778842911981.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Replace off-subject vineyard monastery image (score 51/100) with authentic flatland Srem old-growth pedunculate oak woodland (Bosut & Studva rivers). Zero hills or conifers.',
    recommendedComposition:
      'Horizontal 4:3 cathedral-like morning light filtering through towering centuries-old Srem oak trunks above a quiet forest trail and leaf litter.',
  },
  'FT-03': {
    productionClass: 'A',
    priority: 'P2-HIGH',
    requiredReferences:
      'Authorized IDEMO photo: zagajicka_hills.jpg (CC BY-SA 4.0, 4032x3024 authentic Deliblato Sands steppe-forest border)',
    referencePreviewUrl: assetUrl('zagajicka_hills.jpg'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Anchor rolling sandy Banat dunes, black-pine shelterbelts, and steppe grass to zagajicka_hills.jpg. Show subtle distant red deer silhouette in morning mist — never staged zoo close-ups or African savanna look.',
    recommendedComposition:
      'Horizontal 4:3 wide wildlife-editorial dawn view across misty Deliblato sand-steppe meadows with a wild Banat stag at natural documentary distance.',
  },
  'G-06': {
    productionClass: 'A',
    priority: 'P1-CRITICAL',
    requiredReferences:
      'Authorized IDEMO refs: gradac_river_canyon.jpg (3072x2304) + /media/serbia-curated/rs_108_the_clear_river_escape_gradac_river_.webp + verified Kumova/Valjevo traditional wooden vodenica photo',
    referencePreviewUrl: assetUrl('gradac_river_canyon.jpg'),
    referenceSecondaryUrl: '/media/serbia-curated/rs_108_the_clear_river_escape_gradac_river_.webp',
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Replace wrong Ovčar-Kablar monastery photo (score 46/100) with authentic western Serbian timber-and-stone stream watermill (vodenica potočara) with wooden chute over clear Gradac/Mionica stream — no giant Dutch windmills or oversized overshot Victorian wheels.',
    recommendedComposition:
      'Horizontal 4:3 documentary heritage frame of a modest weathered-timber Serbian watermill nestled beside mossy stones and rushing clear stream.',
  },
  '72': {
    productionClass: 'A',
    priority: 'P3-MEDIUM',
    requiredReferences:
      'Authorized IDEMO photo: perkov_salas_neradin.jpg (4272x2848) + salas_ethno_farm_food_1778847386244.webp',
    referencePreviewUrl: assetUrl('perkov_salas_neradin.jpg'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Depict authentic generic Vojvodina salaš typology (whitewashed Pannonian farmhouse porch, thatched/tiled roof, mulberry tree, flat endless horizon) without cloning any single named private resort.',
    recommendedComposition:
      'Horizontal 4:3 warm late-summer golden-hour view of a traditional whitewashed Vojvodina salaš courtyard beneath shade trees with set linen table.',
  },
  '73': {
    productionClass: 'A',
    priority: 'P3-MEDIUM',
    requiredReferences:
      'Existing IDEMO ref: fruska_gora_herbal_pharmacy_1778847479340.webp + verified Fruška Gora linden/wild-herb apothecary reference',
    referencePreviewUrl: assetUrl('fruska_gora_herbal_pharmacy_1778847479340.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Authentic botanical apothecary still life (dried linden blossom, yarrow, St. John’s wort, amber glass jars, wooden mortar) — never clinical pharmaceutical bottles or fantasy alchemy potions.',
    recommendedComposition:
      'Horizontal 4:3 quiet-luxury editorial still life on weathered oak table beside sunlit stone window overlooking green Fruška Gora woods.',
  },
  'EC-007 (Hero)': {
    productionClass: 'A',
    priority: 'P2-HIGH',
    requiredReferences:
      'Authorized IDEMO Track A ref: /media/serbia-curated/rs_106_serbia_s_layered_canyon_rosomaca_can.webp + fruska_gora_herbal_pharmacy_1778847479340.webp',
    referencePreviewUrl: '/media/serbia-curated/rs_106_serbia_s_layered_canyon_rosomaca_can.webp',
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Create a distinct wide nature-and-botanical wellness editorial hero representing Serbia’s untouched forest & highland trail heritage without reusing the Herbal Pharmacy bottle shot.',
    recommendedComposition:
      'Widescreen 16:9 sunlit mountain-meadow footpath curving along a wildflower-lined Balkan ridge into misty wooded hills.',
  },
  'EC-007 (Gallery #2)': {
    productionClass: 'A',
    priority: 'P2-HIGH',
    requiredReferences:
      'Authorized IDEMO ref: divcibare_maljen_trail.webp (1920x1285) + beehive_air_therapy_1778845890030.webp',
    referencePreviewUrl: assetUrl('divcibare_maljen_trail.webp'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Replace off-subject beehive wellness image on Nature & Trails Gallery #2 (score 62/100) with authentic western Serbian pine-and-meadow forest trail photography anchored on Maljen/Divčibare flora.',
    recommendedComposition:
      'Horizontal 16:10 golden morning light shafting through tall highland pines onto a natural earth footpath.',
  },
  '142': {
    productionClass: 'A',
    priority: 'P2-HIGH',
    requiredReferences:
      'Existing IDEMO ref: zlakusa_pottery_craft_1778841163739.webp + verified authentic Zlakusa unglazed calcite-speckled sač / clay pot culinary reference',
    referencePreviewUrl: assetUrl('zlakusa_pottery_craft_1778841163739.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Focus specifically on the slow-cooked gastronomic experience (authentic speckled dark-grey unglazed Zlakusa clay pot simmering over wood embers with traditional Serbian stew) — distinct from Class E artisan pottery workshop entries (8, G-01, EC-008 Hero).',
    recommendedComposition:
      'Horizontal 4:3 intimate fire-lit culinary editorial frame of a dark speckled Zlakusa earthen pot resting beside glowing beech embers on a rustic stone hearth.',
  },
  '51': {
    productionClass: 'A',
    priority: 'P3-MEDIUM',
    requiredReferences:
      'Existing IDEMO ref: belgrade_design_district_1778845854594.webp + verified Čumićevo Sokače / Dorćol independent studio courtyard reference',
    referencePreviewUrl: assetUrl('belgrade_design_district_1778845854594.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Represent Belgrade’s authentic independent design district ethos (repurposed brutalist arcade & Dorćol concept-store facades) without fabricating branded luxury flagship logos.',
    recommendedComposition:
      'Horizontal 4:3 editorial urban frame capturing minimalist ceramic/textile studio vitrines inside a sunlit Belgrade courtyard passage.',
  },
  '60': {
    productionClass: 'A',
    priority: 'P3-MEDIUM',
    requiredReferences:
      'Existing IDEMO ref: belgrade_waterfront_rooftop_1778846450339.webp + verified Sava-Danube confluence / Kalemegdan skyline sunset reference',
    referencePreviewUrl: assetUrl('belgrade_waterfront_rooftop_1778846450339.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Preserve Belgrade’s authentic Sava River and Kalemegdan/Branko’s Bridge dusk skyline silhouette — do not substitute Dubai/Manhattan skyscrapers or fictional infinity pools.',
    recommendedComposition:
      'Horizontal 4:3 refined dusk rooftop terrace foreground overlooking the real Sava confluence twilight glow.',
  },
  '23': {
    productionClass: 'A',
    priority: 'P2-HIGH',
    requiredReferences:
      'Existing IDEMO ref: silosi_belgrade_industrial_night_1778842947193.webp + verified real Dorćol Danube concrete grain silos architectural photo',
    referencePreviewUrl: assetUrl('silosi_belgrade_industrial_night_1778842947193.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Preserve the unmistakable row of towering cylindrical brutalist concrete Danube grain silos in Dorćol (Silosi Beograd) and riverside promenade. No invented glass skyscrapers or fictional concert stages.',
    recommendedComposition:
      'Horizontal 4:3 golden-hour-to-dusk architectural waterfront frame capturing the monumental concrete silos reflected calmly along the Danube embankment.',
  },
  'EC-005 (Gallery #1)': {
    productionClass: 'A',
    priority: 'P2-HIGH',
    requiredReferences:
      'Existing IDEMO ref: silosi_belgrade_industrial_night_1778842947193.webp + verified Dorćol / Kosančićev Venac hidden urban courtyard photo',
    referencePreviewUrl: assetUrl('silosi_belgrade_industrial_night_1778842947193.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Distinct urban-Belgrade editorial composition from ID 23, depicting authentic industrial-creative Danube waterfront atmosphere in Dorćol without duplicating the primary Silosi card.',
    recommendedComposition:
      'Horizontal 16:10 quiet twilight gallery view along weathered riverside concrete architecture and warm ambient cultural-space light.',
  },
  'WELCOME-HERO-FRI': {
    productionClass: 'A',
    priority: 'P2-HIGH',
    requiredReferences:
      'Existing IDEMO ref: belgrade_splavovi_1778841081901.webp + verified Sava/Danube Ušće river embankment twilight reference',
    referencePreviewUrl: assetUrl('belgrade_splavovi_1778841081901.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Depict authentic Belgrade riverside floating-venue atmosphere along the Sava/Danube confluence at blue hour — elegant, understated warm river reflections rather than loud neon nightclub clichés.',
    recommendedComposition:
      'Widescreen 16:9 blue-hour waterfront panorama with warm golden lights reflecting across the calm Sava toward Kalemegdan.',
  },
  'WELCOME-HERO-WED': {
    productionClass: 'A',
    priority: 'P2-HIGH',
    requiredReferences:
      'Existing IDEMO ref: manasija_monastery_1778841065960.webp + verified Manasija Monastery fortified 11-tower Resava wall photo',
    referencePreviewUrl: assetUrl('manasija_monastery_1778841065960.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Strictly preserve Manasija Monastery’s exact Morava-school five-domed limestone church enclosed by Despot Stefan’s massive 15th-century crenellated defensive walls and tall square keep (Despotova kula). Zero invented extra domes or gothic spires.',
    recommendedComposition:
      'Widescreen 16:9 golden-hour elevated view framing Manasija’s fortified stone ramparts and central church rising from lush green Resava valley hills.',
  },
  'HOME-INSIDER-KAFANA': {
    productionClass: 'A',
    priority: 'P2-HIGH',
    requiredReferences:
      'Existing IDEMO ref: zemun_danube_kafana_1778846414640.webp + verified authentic Skadarlija / Zemun historic kafana interior reference',
    referencePreviewUrl: assetUrl('zemun_danube_kafana_1778846414640.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Capture authentic old-Belgrade / Zemun kafana hospitality: crisp linen or classic woven tablecloth, copper džezva / small čokanjčić rakija glass, warm wooden paneling, understated acoustic evening mood — zero tourist kitsch.',
    recommendedComposition:
      'Horizontal 4:3 intimate candlelit editorial vignette of an authentic kafana table set for an unhurried evening conversation.',
  },
  'SEASONAL-MARCH': {
    productionClass: 'A',
    priority: 'P2-HIGH',
    requiredReferences:
      'Existing IDEMO ref: march_heritage_1779810042111.webp + verified Belgrade Kalemegdan / Kosančićev Venac early-spring architectural photo',
    referencePreviewUrl: assetUrl('march_heritage_1779810042111.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Authentic early-spring March light in Serbia (crisp pale sky, budding plane trees, historic Belgrade/Novi Sad stone facades) — no midsummer lushness or invented landmarks.',
    recommendedComposition:
      'Widescreen 16:9 architectural spring promenade with uncluttered upper/lower margins to prevent mobile seasonal card cropping defects.',
  },
  'SEASONAL-APRIL': {
    productionClass: 'A',
    priority: 'P3-MEDIUM',
    requiredReferences:
      'Existing IDEMO ref: april_fruska_gora_1779810058272.webp + verified Fruška Gora spring beech woodland photo',
    referencePreviewUrl: assetUrl('april_fruska_gora_1779810058272.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Authentic April fresh-green Fruška Gora beech & linden forest canopy with wild spring woodland floor — accurate Serbian lowland-mountain ecosystem.',
    recommendedComposition:
      'Widescreen 16:9 luminous forest footpath leading gently through fresh April foliage; focal center clear of title overlay zones.',
  },
  'SEASONAL-JUNE': {
    productionClass: 'A',
    priority: 'P3-MEDIUM',
    requiredReferences:
      'Existing IDEMO ref: june_silosi_1779810096101.webp + verified Belgrade Danube creative riverside sunset photo',
    referencePreviewUrl: assetUrl('june_silosi_1779810096101.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Authentic early-summer June golden hour along Belgrade’s Danube waterfront / creative district with real river proportions and natural warm evening atmosphere.',
    recommendedComposition:
      'Widescreen 16:9 relaxed waterfront architectural horizon bathed in warm June sunset light, mobile-safe centered subject.',
  },
  'SEASONAL-JULY': {
    productionClass: 'A',
    priority: 'P2-HIGH',
    requiredReferences:
      'Existing IDEMO ref: july_exit_1779810113925.webp + verified Petrovaradin Fortress Novi Sad Danube summer dusk photo',
    referencePreviewUrl: assetUrl('july_exit_1779810113925.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Preserve Petrovaradin Fortress’s authentic Baroque clock tower and Danube ramparts in warm July dusk light — do not invent fictional mega-festival stages or fabricated brand logos.',
    recommendedComposition:
      'Widescreen 16:9 high-summer dusk view across the Danube toward the softly illuminated brick bastions of Petrovaradin Fortress.',
  },
  'SEASONAL-AUGUST': {
    productionClass: 'A',
    priority: 'P1-CRITICAL',
    requiredReferences:
      'Existing IDEMO ref: august_guca_1779810130927.webp + verified Western Serbia Dragačevo / Tara high-summer hillside photo',
    referencePreviewUrl: assetUrl('august_guca_1779810130927.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Replace cartoon-like legacy render (score 52/100) with authentic high-summer Western Serbian golden hillside & warm brass-evening cultural ambiance without stereotyping or fictional architecture.',
    recommendedComposition:
      'Widescreen 16:9 warm August sunset light sweeping across Western Serbia’s sunlit green hills and heritage village roofs.',
  },
  'SEASONAL-SEPTEMBER': {
    productionClass: 'A',
    priority: 'P3-MEDIUM',
    requiredReferences:
      'Existing IDEMO ref: september_vineyards_1779810155795.webp + prokuplje_toplica_hisar.jpg (4496x3000)',
    referencePreviewUrl: assetUrl('september_vineyards_1779810155795.webp'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Authentic Serbian September grape-harvest vineyards (Šumadija / Fruška Gora / Negotin terroir) with natural early-autumn gold foliage — no Tuscan cypress trees.',
    recommendedComposition:
      'Widescreen 16:9 golden-hour vineyard rows descending gentle Serbian hills toward misty valley light.',
  },
  'SEASONAL-DECEMBER': {
    productionClass: 'A',
    priority: 'P3-MEDIUM',
    requiredReferences:
      'Existing IDEMO ref: december_zemun_1779810208124.webp + verified Zemun Gardoš Tower / Kopaonik winter twilight photo',
    referencePreviewUrl: assetUrl('december_zemun_1779810208124.webp'),
    referenceStatus: 'STYLIZED_LEGACY_NEEDS_REAL_REF',
    authenticityConstraints:
      'Preserve authentic Zemun terracotta roofs and Millennium Tower (Gardoš) under light December winter dusk frost — never transform Zemun into an Austrian alpine ski village.',
    recommendedComposition:
      'Widescreen 16:9 serene blue-hour winter overlook across softly lit Zemun rooftops toward the frosty Danube.',
  },

  // =========================================================================
  // CLASS B — AUTHENTIC PHOTOGRAPHY WITH ENHANCEMENT (9 VERIFIED HIGH-RES REAL PHOTOS)
  // =========================================================================
  '112': {
    productionClass: 'B',
    priority: 'P2-HIGH',
    requiredReferences: 'Authorized IDEMO photo: zagajicka_hills.jpg (CC BY-SA 4.0, 4032x3024 native landscape)',
    referencePreviewUrl: assetUrl('zagajicka_hills.jpg'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Genuine high-resolution photograph of Zagajička Hills. Enhance ONLY via darkroom exposure balance, natural warm-green tonal refinement, micro-contrast on dune contours, and crisp 4:3 crop — zero generative alteration.',
    recommendedComposition: 'Preserve sweeping undulating grassy dune contours in native 4:3 framing with balanced sky-to-hill ratio.',
  },
  'EC-010 (Gallery #1)': {
    productionClass: 'B',
    priority: 'P3-MEDIUM',
    requiredReferences: 'Authorized IDEMO photo: zagajicka_hills.jpg (CC BY-SA 4.0, 4032x3024 native landscape)',
    referencePreviewUrl: assetUrl('zagajicka_hills.jpg'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Apply clean 16:10 darkroom crop and subtle golden-hour luminance grading on authentic zagajicka_hills.jpg without altering topography.',
    recommendedComposition: '16:10 panoramic dune horizon emphasizing rhythmic shadows across the Banat sand hills.',
  },
  '105': {
    productionClass: 'B',
    priority: 'P2-HIGH',
    requiredReferences: 'Authorized IDEMO photo: jerma_gorge_canyon_road.webp (CC BY-SA 4.0, 1920x1280)',
    referencePreviewUrl: assetUrl('jerma_gorge_canyon_road.webp'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Already scored 82/100 as an authentic real photograph of Jerma Gorge limestone cliffs and canyon road. Restrained tonal/shadow enhancement and 4:3 crop only — zero synthetic additions.',
    recommendedComposition: 'Tighten 4:3 framing around the sheer vertical limestone walls and winding river gorge road.',
  },
  '107': {
    productionClass: 'B',
    priority: 'P2-HIGH',
    requiredReferences: 'Authorized IDEMO photo: krupaj_spring_homolje.webp (CC BY-SA 4.0, 1920x1440)',
    referencePreviewUrl: assetUrl('krupaj_spring_homolje.webp'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Authentic 4:3 photograph of Krupaj karst spring (Homolje). Preserve true mineral turquoise water hue without oversaturating into artificial neon; lift deep forest shadows and balance highlights.',
    recommendedComposition: 'Native 4:3 centered karst spring pool framed by mossy limestone and woodland canopy.',
  },
  '156': {
    productionClass: 'B',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Authorized IDEMO photo: perkov_salas_neradin.jpg (CC BY-SA 4.0, 4272x2848 genuine property photo)',
    referencePreviewUrl: assetUrl('perkov_salas_neradin.jpg'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Genuine high-res 4272x2848 photograph of the actual Perkov Salaš estate in Neradin. Because it is a real named rural household, preserve exact building fidelity via horizon straightening, sky/shadow recovery, clutter-free 4:3 crop, and warm natural grading (if still below 80/100 post-grade, supplement with official host kit).',
    recommendedComposition: 'Clean 4:3 editorial architectural crop isolating the authentic timber porch & courtyard.',
  },
  '161': {
    productionClass: 'B',
    priority: 'P2-HIGH',
    requiredReferences: 'Authorized IDEMO photo: babina_reka.jpg (CC BY-SA 4.0, 4272x2848 genuine estate photo)',
    referencePreviewUrl: assetUrl('babina_reka.jpg'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Genuine 4272x2848 photograph of Babina Reka Ethno Estate. Enhance strictly via exposure recovery, natural green tonal grading, and balanced 4:3 crop without inventing structures or amenities.',
    recommendedComposition: 'Balanced 4:3 reflection-and-estate framing showcasing the real lakeside setting.',
  },
  'F1-02': {
    productionClass: 'B',
    priority: 'P2-HIGH',
    requiredReferences: 'Authorized IDEMO photo: midzor_stara_planina.webp (CC BY-SA 4.0, 1920x1440)',
    referencePreviewUrl: assetUrl('midzor_stara_planina.webp'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Already scored 83/100 as an authentic real 4:3 photograph of Midžor summit ridge (2,169m). Preserve exact Stara Planina skyline; apply light atmospheric clarity, sky highlight recovery, and cohesive IDEMO color grade.',
    recommendedComposition: 'Native 4:3 sweeping summit ridge line leading cleanly across Stara Planina.',
  },
  'F1-04': {
    productionClass: 'B',
    priority: 'P2-HIGH',
    requiredReferences: 'Authorized IDEMO photo: rajac_meadow_trail.webp (CC BY-SA 4.0, 1920x1285)',
    referencePreviewUrl: assetUrl('rajac_meadow_trail.webp'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Authentic high-res photograph of Rajac mountain meadow trail. Enhance via warm daylight color grading, horizon leveling, foreground grass clarity, and clean 4:3 crop.',
    recommendedComposition: '4:3 horizontal highland meadow trail with clear depth into the Suvobor hills.',
  },
  'F1-07': {
    productionClass: 'B',
    priority: 'P3-MEDIUM',
    requiredReferences: 'Authorized IDEMO photo: divcibare_maljen_trail.webp (CC BY-SA 3.0, 1920x1285)',
    referencePreviewUrl: assetUrl('divcibare_maljen_trail.webp'),
    referenceStatus: 'VERIFIED_REAL_PHOTO_IN_IDEMO',
    authenticityConstraints:
      'Authentic 1920x1285 photograph of Divčibare / Maljen pine trail (score 78/100). Apply restrained darkroom exposure/contrast polish and 4:3 framing only.',
    recommendedComposition: '4:3 balanced trail vista through authentic Maljen highland conifers.',
  },

  // =========================================================================
  // CLASS C — ORIGINAL EDITORIAL ILLUSTRATION (4 COMPOSITE MULTI-STOP ITINERARIES)
  // =========================================================================
  '125': {
    productionClass: 'C',
    priority: 'P3-MEDIUM',
    requiredReferences:
      'Editorial architectural silhouettes: Oplenac St. George Mausoleum + Royal Winery cellar (oplenac_mausoleum_mosaics_1778846378714.webp as iconography guide)',
    referencePreviewUrl: assetUrl('oplenac_mausoleum_mosaics_1778846378714.webp'),
    referenceStatus: 'CONCEPTUAL_ILLUSTRATION',
    authenticityConstraints:
      'Multi-stop half-day journey (mausoleum + royal heritage + historic winery). Render as refined IDEMO editorial ink-and-wash travel plate with accurate Oplenac five-dome marble silhouette and vine motif — clearly illustrative provenance.',
    recommendedComposition: '4:3 balanced editorial vignette plate on warm ivory paper tone with oxblood/slate accents matching IDEMO Editorial Luxury.',
  },
  '129': {
    productionClass: 'C',
    priority: 'P3-MEDIUM',
    requiredReferences:
      'Multi-region conceptual journey (Eastern/Southern Serbia hidden villages, monasteries & canyons); reference Serbia topographic contours',
    referencePreviewUrl: assetUrl('gostusa_stone_village_1778846432213.webp'),
    referenceStatus: 'CONCEPTUAL_ILLUSTRATION',
    authenticityConstraints:
      'Thematic multi-destination editorial overview rather than a single geographic coordinate. Depict as an understated fine-art cartographic/editorial landscape plate avoiding misleading single-site promises.',
    recommendedComposition: '4:3 tranquil layered Balkan hill-and-river editorial illustration with refined negative space.',
  },
  'PKG-024': {
    productionClass: 'C',
    priority: 'P2-HIGH',
    requiredReferences:
      'Authorized Track A ref: /media/serbia-curated/rs_4_vrnjacka_banja.webp (Belimarković Villa architectural cue) + Vrnjačka Banja Belle Époque mineral pavilion motifs',
    referencePreviewUrl: '/media/serbia-curated/rs_4_vrnjacka_banja.webp',
    referenceStatus: 'CONCEPTUAL_ILLUSTRATION',
    authenticityConstraints:
      'Curated multi-venue thermal wellness package (not a single hotel or clinical facility). Use an understated Belle Époque spa-architecture editorial illustration — zero fabricated clinical interiors or spa pools.',
    recommendedComposition: '4:3 calm architectural ink-and-watercolor plate evoking Vrnjačka Banja’s historic promenade and mineral pavilions.',
  },
  'PKG-028': {
    productionClass: 'C',
    priority: 'P2-HIGH',
    requiredReferences:
      'Banat craft & Kovačica heritage visual cues (kovacica_naive_art_gallery_1778844026577.webp) — original IDEMO editorial plate (never copy copyrighted living artists’ paintings)',
    referencePreviewUrl: assetUrl('kovacica_naive_art_gallery_1778844026577.webp'),
    referenceStatus: 'CONCEPTUAL_ILLUSTRATION',
    authenticityConstraints:
      'Multi-atelier cultural trail package across Kovačica and Banat. Must be an original editorial travel illustration evoking Banat craft heritage without imitating or copying any specific living Kovačica painter’s copyrighted work.',
    recommendedComposition: '4:3 refined editorial craft-trail plate on warm cream ground with restrained folk-textile geometry.',
  },

  // =========================================================================
  // CLASS D — OFFICIAL PROVIDER PHOTOGRAPHY REQUIRED (36 ITEMS: 18 MEDICAL + 18 NAMED COMMERCIAL/VENUES/FESTIVALS)
  // =========================================================================
  'med-clinic-01': {
    productionClass: 'D',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Official press/partner kit required directly from Cvejanović Dental Clinic (Belgrade)',
    referencePreviewUrl: assetUrl('belgrade_dental_tourism_1778850826873.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'MEDICAL POLICY MANDATE: Never generate or fabricate clinical facilities, dental chairs, equipment, medical personnel, or treatment outcomes. Official clinic-supplied photography only.',
    recommendedComposition: '4:3 real clinic reception or verified modern consultation suite supplied by Cvejanović Dental Clinic.',
  },
  'med-clinic-02': {
    productionClass: 'D',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Official press/partner kit required directly from Bolnica Colić (Belgrade)',
    referencePreviewUrl: assetUrl('kozarev_clinic_facade_1778841270253.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'MEDICAL POLICY MANDATE: Remove wrong Kozarev facade. Never fabricate surgical suites, hospital architecture, or clinical staff. Official Bolnica Colić photography only.',
    recommendedComposition: '4:3 authentic Bolnica Colić exterior facade or patient lounge provided by the hospital.',
  },
  'med-clinic-03': {
    productionClass: 'D',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Official press/partner kit required directly from Acibadem Bel Medic (Corrective & Plastic Surgery)',
    referencePreviewUrl: assetUrl('zepter_hotel_wellness_serbia_1778844098516.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'MEDICAL POLICY MANDATE: Remove mis-assigned hotel wellness image. Zero AI-generated hospital environments or before/after claims. Official Acibadem Bel Medic imagery only.',
    recommendedComposition: '4:3 real Acibadem Bel Medic hospital exterior or consultation lounge.',
  },
  'med-clinic-04': {
    productionClass: 'D',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Official press/partner kit required directly from AHT Hair Restoration Clinic Belgrade',
    referencePreviewUrl: assetUrl('belgrade_head_spa_clinic_1778844012037.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'MEDICAL POLICY MANDATE: Never fabricate trichology equipment, clinical procedures, or results. Official AHT Clinic photography only.',
    recommendedComposition: '4:3 verified clinic interior / reception supplied by AHT Hair Restoration Clinic.',
  },
  'med-clinic-05': {
    productionClass: 'D',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Official press/partner kit required directly from Diva Laser & Aesthetic Dermatology Center',
    referencePreviewUrl: assetUrl('regenerative_aesthetic_tara_1778850895666.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'MEDICAL POLICY MANDATE: Remove off-subject Tara forest spa image (score 31/100). Never generate laser equipment or clinical dermatology rooms. Official Diva Center photography only.',
    recommendedComposition: '4:3 authentic Diva Center clinic suite or consultation room supplied by provider.',
  },
  'med-clinic-06': {
    productionClass: 'D',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Official press/partner kit required directly from Special Hospital Sveti Vid (Belgrade)',
    referencePreviewUrl: assetUrl('japanese_head_spa_belgrade_1778850862118.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'MEDICAL POLICY MANDATE: Remove wrong head-spa salon image (score 36/100). Zero fabricated ophthalmic equipment or operating rooms. Official Sveti Vid photography only.',
    recommendedComposition: '4:3 verified Sveti Vid hospital facade or architectural interior provided by hospital.',
  },
  'med-clinic-07': {
    productionClass: 'D',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Official press/partner kit required directly from Profesional Eye Hospital (Belgrade)',
    referencePreviewUrl: assetUrl('serbian_rehab_wellness_1778845100201.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'MEDICAL POLICY MANDATE: Never fabricate laser vision suites or ophthalmic instruments. Official Profesional Eye Hospital press photography only.',
    recommendedComposition: '4:3 real clinic exterior or modern patient reception supplied by Profesional Eye Hospital.',
  },
  'med-clinic-08': {
    productionClass: 'D',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Official press/partner kit required directly from Acibadem Bel Medic (Executive Diagnostics & Orthopedics)',
    referencePreviewUrl: assetUrl('serbian_rehab_wellness_1778845100201.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'MEDICAL POLICY MANDATE: Distinct official Acibadem Bel Medic diagnostic center photography required; zero synthetic medical scanners or hospital wards.',
    recommendedComposition: '4:3 official Acibadem Bel Medic hospital architecture or patient lounge.',
  },
  'med-clinic-10': {
    productionClass: 'D',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Official press/partner kit required directly from Poliklinika Consilium (Novi Sad)',
    referencePreviewUrl: assetUrl('gallery_matica_srpska_novi_sad.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'MEDICAL POLICY MANDATE: Remove mis-assigned Gallery of Matica Srpska art museum photo. Official Poliklinika Consilium facility photography only.',
    recommendedComposition: '4:3 authentic Poliklinika Consilium Novi Sad exterior or reception.',
  },
  'med-clinic-11': {
    productionClass: 'D',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Official press/partner kit required directly from Vidar Orasis Swiss Eye Hospital (Novi Sad)',
    referencePreviewUrl: assetUrl('gallery_matica_srpska_novi_sad.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'MEDICAL POLICY MANDATE: Remove mis-assigned art museum photo. Zero fabricated ophthalmic surgical rooms. Official Vidar Orasis photography only.',
    recommendedComposition: '4:3 authentic Vidar Orasis hospital exterior or reception supplied by provider.',
  },
  'med-clinic-14': {
    productionClass: 'D',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Official press/partner kit required directly from Poliklinika Human (Niš)',
    referencePreviewUrl: assetUrl('nis_fortress_stambol_gate_1778845134540.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'MEDICAL POLICY MANDATE: Remove off-subject Niš Fortress gate photo. Official Poliklinika Human diagnostics center photography only.',
    recommendedComposition: '4:3 verified Poliklinika Human facility interior/exterior supplied by provider.',
  },
  'med-clinic-15': {
    productionClass: 'D',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Official press/partner kit required directly from Special Hospital Merkur (Vrnjačka Banja)',
    referencePreviewUrl: assetUrl('vrnjacka_banja_medical_spa_1778850810566.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'MEDICAL POLICY MANDATE: Never fabricate medical rehabilitation pools, hydrotherapy equipment, or hospital interiors. Official Special Hospital Merkur imagery only.',
    recommendedComposition: '4:3 official Special Hospital Merkur thermal pavilion or exterior supplied by institution.',
  },
  '35': {
    productionClass: 'D',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Official partner clinic photography kit from vetted Belgrade regenerative medicine providers',
    referencePreviewUrl: assetUrl('belgrade_head_spa_clinic_1778844012037.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'MEDICAL POLICY MANDATE: Strictly prohibit AI-generated clinical procedures, IV lounges, or medical labs. Use vetted official provider photography only.',
    recommendedComposition: '4:3 verified partner clinic hospitality reception / architectural suite.',
  },
  '24': {
    productionClass: 'D',
    priority: 'P2-HIGH',
    requiredReferences: 'Official institutional press kit required from Special Hospital Čigota (Zlatibor)',
    referencePreviewUrl: assetUrl('cigota_zlatibor_hospital_1778842964692.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'MEDICAL POLICY MANDATE: Named state medical hospital. Never invent or alter Čigota’s actual architectural building, clinical rooms, or rehabilitation facilities.',
    recommendedComposition: '4:3 official Special Hospital Čigota architectural exterior set against Zlatibor pines.',
  },
  '88': {
    productionClass: 'D',
    priority: 'P2-HIGH',
    requiredReferences: 'Official institutional media kit from Special Hospital Čigota Metabolic Program (Zlatibor)',
    referencePreviewUrl: assetUrl('cigota_zlatibor_metabolic_1778850846208.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'MEDICAL POLICY MANDATE: Clinical medical package tied to Special Hospital Čigota. Zero fabricated medical assessments, clinical interiors, or health outcomes.',
    recommendedComposition: '4:3 official Čigota wellness/grounds photography provided by the medical institution.',
  },
  '90': {
    productionClass: 'D',
    priority: 'P2-HIGH',
    requiredReferences: 'Official provider media kit from Sokobanja Special Hospital / certified respiratory retreat partner',
    referencePreviewUrl: assetUrl('sokobanja_respiratory_recovery_1778850880010.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'MEDICAL POLICY MANDATE: Medical respiratory recovery package. Never fabricate inhalation clinics, medical personnel, or unverified spa rooms.',
    recommendedComposition: '4:3 official provider photography of Sokobanja’s real historic Amam / thermal park or partner medical sanctuary.',
  },
  '92': {
    productionClass: 'D',
    priority: 'P2-HIGH',
    requiredReferences: 'Official provider media kit from Prolom Banja / Hotel Radan medical thermal spa',
    referencePreviewUrl: assetUrl('prolom_banja_alkaline_spa_1778850911305.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'MEDICAL POLICY MANDATE: Named medical spa package. Never fabricate thermal pools, clinical suites, or treatment outcomes; obtain official Prolom Banja press photography.',
    recommendedComposition: '4:3 official Prolom Banja thermal spring / wellness pavilion photograph.',
  },
  '94': {
    productionClass: 'D',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Official partner photography kit from participating Serbian Medical Thermal Spas (Merkur / Atomska Banja / Prolom)',
    referencePreviewUrl: assetUrl('serbian_thermal_spa_tour_1778850947138.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'MEDICAL POLICY MANDATE: Replace low-scoring stylized render (score 28/100) with authentic provider-supplied thermal-medical sanctuary photography — zero fabricated clinical amenities.',
    recommendedComposition: '4:3 official architectural photograph of a participating Serbian medical thermal spa pavilion.',
  },
  '65': {
    productionClass: 'D',
    priority: 'P2-HIGH',
    requiredReferences: 'Official EXPO 2027 Belgrade Company press kit / authorized architectural visualizations only',
    referencePreviewUrl: assetUrl('expo_2027_belgrade_render.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'Official international exhibition masterplan under construction. Never invent alternative architectural pavilions or unapproved masterplan renders; use official EXPO 2027 press assets only.',
    recommendedComposition: '4:3 or 16:9 authorized EXPO 2027 masterplan / national pavilion visual.',
  },
  '68': {
    productionClass: 'D',
    priority: 'P2-HIGH',
    requiredReferences: 'Official press kit from Bitef Theatre & Bitef Festival (Belgrade)',
    referencePreviewUrl: assetUrl('bitef_theatre_belgrade_modern_1778847369770.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'Named historic cultural institution housed in a former Evangelical church on Skver Mire Trailović. Official Bitef exterior/stage press photography required to avoid fabricating actual theatre architecture or productions.',
    recommendedComposition: '4:3 official Bitef Theatre brick church facade or licensed performance still.',
  },
  '69': {
    productionClass: 'D',
    priority: 'P2-HIGH',
    requiredReferences: 'Official press kit from Serbian National Theatre (Srpsko narodno pozorište, Novi Sad)',
    referencePreviewUrl: assetUrl('national_theatre_novi_sad_1778847437149.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'Iconic modernist white-marble theatre landmark in central Novi Sad. Official institutional facade or Grand Stage press photography required; never fabricate auditorium interiors.',
    recommendedComposition: '4:3 official dusk facade or stage architectural photo from Serbian National Theatre.',
  },
  '11': {
    productionClass: 'D',
    priority: 'P3-MEDIUM',
    requiredReferences: 'Official brand/distillery press kit from Distillery Zarić (Kosjerić)',
    referencePreviewUrl: assetUrl('distillery_zaric_modern_1778841217471.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'Named private commercial distillery. Never fabricate copper pot-still halls, barrel aging cellars, or branded tasting rooms; obtain official Distillery Zarić photography.',
    recommendedComposition: '4:3 authentic copper-still hall or oak-barrel cellar photograph supplied by Distillery Zarić.',
  },
  '31': {
    productionClass: 'D',
    priority: 'P2-HIGH',
    requiredReferences: 'Official venue press kit from Drugstore Belgrade (Bulevar Despota Stefana 115)',
    referencePreviewUrl: assetUrl('drugstore_belgrade_club_1778843533726.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'Named iconic underground techno club inside a real former Belgrade slaughterhouse. Never invent its signature concrete acoustic arches or lighting rigs; use authorized venue photography.',
    recommendedComposition: '4:3 authentic low-light architectural club interior supplied by Drugstore Belgrade.',
  },
  '39': {
    productionClass: 'D',
    priority: 'P2-HIGH',
    requiredReferences: 'Official hospitality press kit from Hype Belgrade (Karadjordjeva / Beton Hala)',
    referencePreviewUrl: assetUrl('hype_belgrade_splav_luxury_1778844082665.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'Named private nightlife venue. Prohibits inventing non-existent interiors, bars, or river decks (note: Hype is Beton Hala, not a floating splav!). Official venue photography mandatory.',
    recommendedComposition: '4:3 official venue interior/atmosphere photograph supplied by Hype Belgrade.',
  },
  '41': {
    productionClass: 'D',
    priority: 'P3-MEDIUM',
    requiredReferences: 'Official private-venue press kit from Humska Cigar Lounge (Belgrade)',
    referencePreviewUrl: assetUrl('humska_whisky_lounge_1778845065740.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'Named private hospitality lounge. Prohibits fabricated leather seating, humidor cabinets, or bar shelves; official venue photography required.',
    recommendedComposition: '4:3 authentic warm-lit lounge interior supplied by Humska Cigar Lounge.',
  },
  '70': {
    productionClass: 'D',
    priority: 'P3-MEDIUM',
    requiredReferences: 'Official press kit from Guča Dragačevo Assembly of Trumpet Players (Turistička organizacija Dragačevo)',
    referencePreviewUrl: assetUrl('guca_trumpet_festival_spirit_1778847458509.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'Named live cultural festival. Use genuine accredited press photography of real brass ensembles at Guča rather than synthetic crowds or distorted brass instruments.',
    recommendedComposition: '4:3 documentary festival still of brass musicians in golden twilight.',
  },
  '71': {
    productionClass: 'D',
    priority: 'P2-HIGH',
    requiredReferences: 'Official press kit from Belgrade Jazz Festival / Dom Omladine Beograda',
    referencePreviewUrl: assetUrl('belgrade_jazz_club_atmosphere_1778847420275.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'Named official international jazz festival. Never synthesize musicians, hands on instruments, or fictional concert halls; use accredited festival press photography.',
    recommendedComposition: '4:3 moody documentary live-stage photograph supplied by Belgrade Jazz Festival.',
  },
  '101': {
    productionClass: 'D',
    priority: 'P3-MEDIUM',
    requiredReferences: 'Official press kit from Nišville Jazz Festival (Niš Fortress)',
    referencePreviewUrl: assetUrl('nisville_jazz_1779796319989.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'Named festival staged inside historic Niš Fortress. Official accredited press photography required for genuine stage and fortress-wall authenticity.',
    recommendedComposition: '4:3 authentic summer evening concert frame inside Niš Fortress supplied by Nišville.',
  },
  '102': {
    productionClass: 'D',
    priority: 'P3-MEDIUM',
    requiredReferences: 'Official press kit from Belgrade Beer Fest (Ušće Park)',
    referencePreviewUrl: assetUrl('belgrade_beer_fest_1779796340949.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'Named major outdoor music festival at Ušće. Official festival press imagery required; never fabricate concert crowds or sponsor stages.',
    recommendedComposition: '4:3 dusk festival atmosphere frame from Ušće supplied by Belgrade Beer Fest.',
  },
  'rec-draft-zestival-uzice': {
    productionClass: 'D',
    priority: 'P2-HIGH',
    requiredReferences: 'Official press kit from Žestival Užice (City of Užice / Regional Chamber of Commerce)',
    referencePreviewUrl: assetUrl('distillery_zaric_modern_1778841217471.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'Remove duplicate Distillery Zarić render. Official festival press photography from Užice Town Square / Žestival organizers required.',
    recommendedComposition: '4:3 authentic artisan fruit-brandy tasting & heritage festival scene supplied by Žestival.',
  },
  '155': {
    productionClass: 'D',
    priority: 'P2-HIGH',
    requiredReferences: 'Official property photography kit from Majkin Salaš (Palić / Subotica)',
    referencePreviewUrl: assetUrl('salas_ethno_farm_food_1778847386244.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'Named private hospitality estate. Policy strictly prohibits fabricating restaurant exteriors, orchards, or guest rooms for a named commercial venue.',
    recommendedComposition: '4:3 authentic courtyard, orchard, and traditional dining terrace supplied by Majkin Salaš.',
  },
  '157': {
    productionClass: 'D',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Official property photography kit from Sunčana Reka Ethno Complex (Banja Koviljača / Drina)',
    referencePreviewUrl: assetUrl('drina_soft_rafting_river_1778848188991.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'Named commercial riverside ethno-resort (score 48/100 due to off-subject river rafting image). Must use genuine property photographs so visitors recognize the real grounds.',
    recommendedComposition: '4:3 authentic riverside complex grounds & Drina bank supplied by Sunčana Reka.',
  },
  '159': {
    productionClass: 'D',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Official property photography kit from Salaš Katai (Mali Iđoš) — replaces unusable 719x960 portrait (score 14/100)',
    referencePreviewUrl: assetUrl('salas_katai_mali_idjos.jpg'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'Lowest-scoring item in entire register (14/100, tiny portrait crop). Named family rural estate requiring authentic landscape property photos directly from Salaš Katai.',
    recommendedComposition: '4:3 horizontal daylight photograph of the authentic Salaš Katai farmstead and bakery courtyard.',
  },
  '162': {
    productionClass: 'D',
    priority: 'P1-CRITICAL',
    requiredReferences: 'Official property photography kit from Etno Naselje Vrdnička Kula (Fruška Gora)',
    referencePreviewUrl: assetUrl('fruska_gora_monastery_vineyard_1778842911981.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'Named luxury ethno-bungalow & wine resort (currently showing wrong monastery photo, score 51/100). Never invent hotel bungalows or spa decks; use official Vrdnička Kula property kit.',
    recommendedComposition: '4:3 official wooden bungalow & wooded Fruška Gora hillside view from Vrdnička Kula.',
  },
  '163': {
    productionClass: 'D',
    priority: 'P2-HIGH',
    requiredReferences: 'Official property photography kit from Zornića Kuća (Baćevac, Barajevo)',
    referencePreviewUrl: assetUrl('salas_ethno_farm_food_1778847386244.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'Named family ethno-estate near Belgrade (currently duplicating generic salaš asset). Obtain official Zornića Kuća garden, veranda, and Šumadija architecture photography.',
    recommendedComposition: '4:3 authentic veranda & green garden estate view supplied by Zornića Kuća.',
  },
  '164': {
    productionClass: 'D',
    priority: 'P2-HIGH',
    requiredReferences: 'Official property photography kit from Gostoljublje Rural Household (Mionica / Maljen)',
    referencePreviewUrl: assetUrl('divcibare_pine_forest_1778845837560.webp'),
    referenceStatus: 'PROVIDER_KIT_REQUIRED',
    authenticityConstraints: 'Named award-winning rural household (currently showing generic pine forest). Must use real photos of the traditional Šumadija wooden vajati cottages supplied by Gostoljublje.',
    recommendedComposition: '4:3 authentic traditional wooden cottages and meadow view supplied by Gostoljublje.',
  },

  // =========================================================================
  // CLASS E — ORIGINAL COMMISSIONED PHOTOGRAPHY ESSENTIAL (10 LIVING CRAFT & UNIQUE HERITAGE ITEMS)
  // =========================================================================
  '8': {
    productionClass: 'E',
    priority: 'P2-HIGH',
    requiredReferences: 'On-location documentary commission in Zlakusa Village (Užice) with master potters',
    referencePreviewUrl: assetUrl('zlakusa_pottery_craft_1778841163739.webp'),
    referenceStatus: 'ON_LOCATION_SHOOT_REQUIRED',
    authenticityConstraints: 'UNESCO Intangible Cultural Heritage. Authentic hand-powered wooden wheel (kolo), crushed calcite-and-clay paste, and open-fire clamp firing must be photographed live — AI risks falsifying historic UNESCO technique.',
    recommendedComposition: '4:3 documentary environmental portrait of a Zlakusa master shaping calcite clay on the authentic wooden hand wheel.',
  },
  'EC-008 (Hero)': {
    productionClass: 'E',
    priority: 'P2-HIGH',
    requiredReferences: 'On-location documentary commission (shared shoot day with ID 8 & G-01 in Zlakusa)',
    referencePreviewUrl: assetUrl('zlakusa_pottery_craft_1778841163739.webp'),
    referenceStatus: 'ON_LOCATION_SHOOT_REQUIRED',
    authenticityConstraints: 'Flagship Special Journey Living Craft collection hero. Must showcase real Serbian living master craftsmanship with genuine hands, raw clay, and authentic workshop light.',
    recommendedComposition: 'Widescreen 16:9 quiet editorial wide-medium view inside a sunlit Zlakusa pottery workshop lined with raw drying earthen vessels.',
  },
  'G-01': {
    productionClass: 'E',
    priority: 'P2-HIGH',
    requiredReferences: 'On-location documentary commission (shared shoot day with ID 8 & EC-008 Hero in Zlakusa)',
    referencePreviewUrl: assetUrl('zlakusa_pottery_craft_1778841163739.webp'),
    referenceStatus: 'ON_LOCATION_SHOOT_REQUIRED',
    authenticityConstraints: 'Distinct documentary frame from ID 8 focusing on hand-coiling tools, calcite-mineral clay texture, and open-hearth wood firing in an authentic Zlakusa family atelier.',
    recommendedComposition: '4:3 intimate close-medium editorial frame of clay-dusted artisan hands and traditional wooden shaping rib.',
  },
  '67': {
    productionClass: 'E',
    priority: 'P2-HIGH',
    requiredReferences: 'On-location documentary commission at Damen/Damsko Srce Pirot Kilim Cooperative (Pirot)',
    referencePreviewUrl: assetUrl('pirot_kilim_weaving_craft_1778847353764.webp'),
    referenceStatus: 'ON_LOCATION_SHOOT_REQUIRED',
    authenticityConstraints: 'Protected Geographical Indication craft. Authentic Pirot vertical wooden loom and exact traditional double-sided geometric patterns (kornjača, gugutke, bomba) must NEVER be hallucinated by AI.',
    recommendedComposition: '4:3 natural-light editorial portrait of a master weaver’s hands working dyed wool threads across an authentic vertical Pirot loom.',
  },
  'G-02': {
    productionClass: 'E',
    priority: 'P2-HIGH',
    requiredReferences: 'On-location documentary commission (shared shoot day with ID 67 in Pirot)',
    referencePreviewUrl: assetUrl('pirot_kilim_weaving_craft_1778847353764.webp'),
    referenceStatus: 'ON_LOCATION_SHOOT_REQUIRED',
    authenticityConstraints: 'Distinct architectural-craft angle from ID 67 showing vertical looms, natural wool skeins, and authentic geometric tapestry geometry without any invented motifs.',
    recommendedComposition: '4:3 textured close-up editorial frame of wooden shuttle, stretched warp threads, and crimson/indigo Pirot wool geometry.',
  },
  'G-03': {
    productionClass: 'E',
    priority: 'P2-HIGH',
    requiredReferences: 'On-location documentary commission at Kovačica Naïve Art Gallery & living painter studios (UNESCO heritage)',
    referencePreviewUrl: assetUrl('kovacica_naive_art_gallery_1778844026577.webp'),
    referenceStatus: 'ON_LOCATION_SHOOT_REQUIRED',
    authenticityConstraints: 'UNESCO Intangible Cultural Heritage (Slovak Naïve Art of Kovačica). Must photograph real accredited living ateliers with artist permission — never synthesize fake naïve paintings.',
    recommendedComposition: '4:3 sunlit studio environmental portrait showing easel, oil palette, and authentic Banat workshop light.',
  },
  'G-07': {
    productionClass: 'E',
    priority: 'P1-CRITICAL',
    requiredReferences: 'On-location documentary commission at traditional Niš silver filigree goldsmith workshop',
    referencePreviewUrl: assetUrl('nis_fortress_stambol_gate_1778845134540.webp'),
    referenceStatus: 'ON_LOCATION_SHOOT_REQUIRED',
    authenticityConstraints: 'Replace completely off-subject Niš Fortress gate (score 45/100). Fine twisted silver wire filigree work, tweezers, and jeweler’s bench require authentic macro documentary photography.',
    recommendedComposition: '4:3 warm workbench macro-editorial shot of artisan hands twisting delicate silver filigree threads under a jeweler’s lamp.',
  },
  'G-08': {
    productionClass: 'E',
    priority: 'P2-HIGH',
    requiredReferences: 'On-location documentary commission at traditional Srem oak & acacia cooperage workshop (Fruška Gora / Sremski Karlovci)',
    referencePreviewUrl: assetUrl('sremski_karlovci_town_1778841131222.webp'),
    referenceStatus: 'ON_LOCATION_SHOOT_REQUIRED',
    authenticityConstraints: 'Replace town streetscape (score 51/100). Authentic Serbian oak/acacia stave bending, iron hoops, and fire-toasting inside a real Srem cooperage workshop must be captured live.',
    recommendedComposition: '4:3 dramatic workshop-light documentary shot of toasted oak barrel staves, wood shavings, and cooper’s iron tools.',
  },
  '53': {
    productionClass: 'E',
    priority: 'P2-HIGH',
    requiredReferences: 'On-location documentary commission at a certified Serbian wooden api-inhalation chamber (Homolje / Fruška Gora)',
    referencePreviewUrl: assetUrl('beehive_air_therapy_1778845890030.webp'),
    referenceStatus: 'ON_LOCATION_SHOOT_REQUIRED',
    authenticityConstraints: 'Wellness & apitherapy experience: must show genuine timber api-chamber construction and authentic protective hive-air vents — never fabricate wellness apparatus or unsafe open bees inside sleeping rooms.',
    recommendedComposition: '4:3 serene sunlit timber api-house exterior & clean natural pine interior with meadow view.',
  },
  '59': {
    productionClass: 'E',
    priority: 'P2-HIGH',
    requiredReferences: 'On-location architectural documentary commission in Gostuša (Stara Planina — Europa Nostra Award site)',
    referencePreviewUrl: assetUrl('gostusa_stone_village_1778846432213.webp'),
    referenceStatus: 'ON_LOCATION_SHOOT_REQUIRED',
    authenticityConstraints: 'Europa Nostra heritage conservation village famed for dry-stone masonry and hand-split Stara Planina stone-slate roofs (kamene ploče). No verified high-res real photo exists in IDEMO storage; on-location shoot is essential to avoid fabricating vernacular masonry.',
    recommendedComposition: '4:3 quiet golden-hour architectural view across Gostuša’s stacked dry-stone walls and lichen-covered slate roofs set against Stara Planina.',
  },
};

function escapeCsv(val: string): string {
  const s = cleanText(val);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function escapeHtml(val: string): string {
  return cleanText(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function main() {
  const csvPath = path.resolve('docs/audits/phase1b/serbia_phase1b_master_register.csv');
  const rawCsv = fs.readFileSync(csvPath, 'utf8');
  const allRows = parseCSV(rawCsv);

  const outstanding = allRows.filter((r) =>
    ['OFFICIAL_CLINIC_KIT', 'COMMISSION_CUSTOM_SHOOT', 'EDITORIAL_ACQUISITION_BRIEF'].includes(
      r.Final_Disposition
    )
  );

  if (outstanding.length !== 109) {
    throw new Error(`Expected exactly 109 outstanding items, found ${outstanding.length}`);
  }

  // Verify 1-to-1 coverage with ITEM_POLICIES
  const outIds = new Set(outstanding.map((r) => r.ID));
  const missingPolicies = outstanding.filter((r) => !ITEM_POLICIES[r.ID]).map((r) => r.ID);
  const extraPolicies = Object.keys(ITEM_POLICIES).filter((id) => !outIds.has(id));
  if (missingPolicies.length || extraPolicies.length) {
    throw new Error(
      `Policy mapping mismatch! Missing: [${missingPolicies.join(', ')}], Extra: [${extraPolicies.join(', ')}]`
    );
  }

  const reclassified = outstanding.map((r) => {
    const p = ITEM_POLICIES[r.ID];
    const aspectRatio = p.requiredAspectRatio || defaultAspectRatio(r.Surface, r.ID);
    const existingInstruction = [
      r.Final_Disposition,
      r.Creator_Decision ? `(Creator: ${r.Creator_Decision})` : '',
      r.Proposed_Solution ? `— ${r.Proposed_Solution}` : '',
    ]
      .filter(Boolean)
      .join(' ');

    return {
      recommendationId: r.ID,
      name: cleanText(r.Title),
      surface: r.Surface,
      category: r.Category,
      phase1Score: Number(r.Total_Score_100) || 0,
      currentFilename: r.Filename,
      currentDimensions: r.Dimensions,
      existingPhotographicInstruction: cleanText(existingInstruction),
      recommendedMethodCode: p.productionClass,
      recommendedProductionMethod: CLASS_LABELS[p.productionClass],
      provenance: CLASS_PROVENANCE[p.productionClass],
      requiredReferencePhotographs: p.requiredReferences,
      referenceStatus: p.referenceStatus,
      referencePreviewUrl: p.referencePreviewUrl,
      referenceSecondaryUrl: p.referenceSecondaryUrl || null,
      criticalAuthenticityConstraints: p.authenticityConstraints,
      recommendedComposition: p.recommendedComposition,
      requiredAspectRatio: aspectRatio,
      priority: p.priority,
      batch1Rank: p.batch1Rank || null,
      batch1Brief: p.batch1Brief || null,
    };
  });

  // Compute summary stats
  const countsByClass: Record<ProductionClass, number> = { A: 0, B: 0, C: 0, D: 0, E: 0 };
  const countsByPriority: Record<PriorityLevel, number> = {
    'P1-CRITICAL': 0,
    'P2-HIGH': 0,
    'P3-MEDIUM': 0,
  };
  const countsByProvenance: Record<ProvenanceType, number> = {
    ai_generated: 0,
    enhanced: 0,
    illustrative: 0,
    original: 0,
  };

  for (const item of reclassified) {
    countsByClass[item.recommendedMethodCode]++;
    countsByPriority[item.priority]++;
    countsByProvenance[item.provenance]++;
  }

  const batch1Candidates = reclassified
    .filter((i) => i.batch1Rank !== null)
    .sort((a, b) => (a.batch1Rank || 99) - (b.batch1Rank || 99));

  if (batch1Candidates.length !== 10) {
    throw new Error(`Expected exactly 10 Batch 1 candidates, got ${batch1Candidates.length}`);
  }

  const outDir = path.resolve('docs/audits/phase2a');
  fs.mkdirSync(outDir, { recursive: true });

  // 1. JSON output
  const jsonPayload = {
    phase: 'PHASE 2A — REVISED PREMIUM PHOTOGRAPHY RECLASSIFICATION & BATCH 1 APPROVAL BRIEF',
    generatedAt: new Date().toISOString(),
    governanceStatus: 'DRAFT_FOR_CREATOR_APPROVAL — ZERO PRODUCTION CHANGES — ZERO IMAGES GENERATED',
    totalOutstandingItems: reclassified.length,
    summaryByClass: {
      A: { label: CLASS_LABELS.A, count: countsByClass.A, provenance: 'ai_generated' },
      B: { label: CLASS_LABELS.B, count: countsByClass.B, provenance: 'enhanced' },
      C: { label: CLASS_LABELS.C, count: countsByClass.C, provenance: 'illustrative' },
      D: { label: CLASS_LABELS.D, count: countsByClass.D, provenance: 'original' },
      E: { label: CLASS_LABELS.E, count: countsByClass.E, provenance: 'original' },
    },
    summaryByPriority: countsByPriority,
    summaryByProvenance: countsByProvenance,
    batch1Top10Candidates: batch1Candidates,
    items: reclassified,
  };

  fs.writeFileSync(
    path.join(outDir, 'phase2a_109_reclassification.json'),
    JSON.stringify(jsonPayload, null, 2),
    'utf8'
  );

  // 2. CSV output (all 9 required columns + provenance + surface + score + batch1 flag)
  const csvHeaders = [
    'Recommendation ID',
    'Name',
    'Surface',
    'Phase 1 Score',
    'Existing photographic instruction',
    'Recommended production method',
    'Provenance',
    'Required reference photographs',
    'Critical authenticity constraints',
    'Recommended composition',
    'Required aspect ratio',
    'Priority',
    'Batch 1 Candidate',
  ];

  const csvLines = [
    csvHeaders.map(escapeCsv).join(','),
    ...reclassified.map((i) =>
      [
        i.recommendationId,
        i.name,
        i.surface,
        String(i.phase1Score),
        i.existingPhotographicInstruction,
        i.recommendedProductionMethod,
        i.provenance,
        i.requiredReferencePhotographs,
        i.criticalAuthenticityConstraints,
        i.recommendedComposition,
        i.requiredAspectRatio,
        i.priority,
        i.batch1Rank ? `BATCH1-#${i.batch1Rank}` : '',
      ]
        .map(escapeCsv)
        .join(',')
    ),
  ];

  fs.writeFileSync(
    path.join(outDir, 'phase2a_109_reclassification.csv'),
    csvLines.join('\n') + '\n',
    'utf8'
  );

  // 3. Interactive Visual Approval Board HTML (IDEMO Editorial Luxury aesthetic, zero C1 chars)
  const html = buildReviewBoardHtml(jsonPayload, batch1Candidates, reclassified);
  fs.writeFileSync(path.join(outDir, 'phase2a_batch1_10_candidates_review.html'), html, 'utf8');

  console.log('PHASE 2A ARTIFACTS GENERATED SUCCESSFULLY:');
  console.log('  Total reclassified:', reclassified.length);
  console.log('  By Class:', JSON.stringify(countsByClass));
  console.log('  By Priority:', JSON.stringify(countsByPriority));
  console.log('  By Provenance:', JSON.stringify(countsByProvenance));
  console.log('  Batch 1 Candidates (10):', batch1Candidates.map((c) => `${c.batch1Rank}:${c.recommendationId}`).join(', '));
}

function buildReviewBoardHtml(
  summary: {
    totalOutstandingItems: number;
    summaryByClass: Record<ProductionClass, { label: string; count: number; provenance: string }>;
  },
  batch1: Array<{
    recommendationId: string;
    name: string;
    surface: string;
    phase1Score: number;
    currentDimensions: string;
    requiredReferencePhotographs: string;
    referencePreviewUrl: string;
    referenceSecondaryUrl: string | null;
    criticalAuthenticityConstraints: string;
    recommendedComposition: string;
    requiredAspectRatio: string;
    priority: string;
    batch1Rank: number | null;
    batch1Brief: {
      editorialObjective: string;
      lightingAndAtmosphere: string;
      cameraAndLens: string;
      mobileSafeZone: string;
      prohibitedAlterations: string[];
    } | null;
  }>,
  allItems: Array<{
    recommendationId: string;
    name: string;
    surface: string;
    phase1Score: number;
    existingPhotographicInstruction: string;
    recommendedMethodCode: ProductionClass;
    recommendedProductionMethod: string;
    provenance: ProvenanceType;
    requiredReferencePhotographs: string;
    referencePreviewUrl: string;
    criticalAuthenticityConstraints: string;
    recommendedComposition: string;
    requiredAspectRatio: string;
    priority: PriorityLevel;
    batch1Rank: number | null;
  }>
): string {
  const batch1CardsHtml = batch1
    .map((c) => {
      const b = c.batch1Brief!;
      return `
      <article class="cand-card" data-id="${escapeHtml(c.recommendationId)}">
        <div class="cand-top">
          <div class="cand-title-group">
            <span class="rank-tag">BATCH 1 — #${c.batch1Rank}</span>
            <span class="id-tag">ID ${escapeHtml(c.recommendationId)}</span>
            <span class="ar-tag">${escapeHtml(c.requiredAspectRatio)}</span>
            <span class="score-tag">Phase 1 Score: ${c.phase1Score}/100</span>
          </div>
          <h3>${escapeHtml(c.name)}</h3>
          <p class="surface-meta">${escapeHtml(c.surface)} · Current: ${escapeHtml(c.currentDimensions)} · Provenance upon approval: <code>ai_generated</code> (reference-locked)</p>
        </div>

        <div class="cand-body">
          <div class="ref-col">
            <div class="ref-label">Authorized Existing IDEMO Reference Photo</div>
            <div class="ref-img-wrap">
              <img src="${escapeHtml(c.referencePreviewUrl)}" alt="Reference for ${escapeHtml(c.name)}" loading="lazy" />
            </div>
            ${
              c.referenceSecondaryUrl
                ? `<div class="ref-sec">
                    <span class="ref-sec-lbl">Secondary Authorized Reference</span>
                    <img src="${escapeHtml(c.referenceSecondaryUrl)}" alt="Secondary reference" loading="lazy" />
                  </div>`
                : ''
            }
            <p class="ref-caption">${escapeHtml(c.requiredReferencePhotographs)}</p>
          </div>

          <div class="brief-col">
            <div class="brief-block">
              <h4>Editorial Objective</h4>
              <p>${escapeHtml(b.editorialObjective)}</p>
            </div>
            <div class="brief-block lock-block">
              <h4>Critical Authenticity Constraints (Locked)</h4>
              <p>${escapeHtml(c.criticalAuthenticityConstraints)}</p>
            </div>
            <div class="brief-grid">
              <div class="brief-block">
                <h4>Recommended Composition</h4>
                <p>${escapeHtml(c.recommendedComposition)}</p>
              </div>
              <div class="brief-block">
                <h4>Lighting &amp; Atmosphere</h4>
                <p>${escapeHtml(b.lightingAndAtmosphere)}</p>
              </div>
              <div class="brief-block">
                <h4>Camera &amp; Lens Direction</h4>
                <p>${escapeHtml(b.cameraAndLens)}</p>
              </div>
              <div class="brief-block">
                <h4>Mobile Safe-Zone Framing</h4>
                <p>${escapeHtml(b.mobileSafeZone)}</p>
              </div>
            </div>
            <div class="brief-block forbid-block">
              <h4>Strictly Prohibited Alterations</h4>
              <ul>${b.prohibitedAlterations.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul>
            </div>

            <div class="decision-bar" data-cid="${escapeHtml(c.recommendationId)}">
              <button type="button" class="btn-dec btn-approve" onclick="setDecision('${escapeHtml(c.recommendationId)}', 'APPROVE_GENERATION')">Approve Generation</button>
              <button type="button" class="btn-dec btn-revise" onclick="setDecision('${escapeHtml(c.recommendationId)}', 'REVISE_BRIEF')">Revise Brief</button>
              <button type="button" class="btn-dec btn-hold" onclick="setDecision('${escapeHtml(c.recommendationId)}', 'HOLD_OR_RECLASSIFY')">Hold / Reclassify</button>
              <span class="dec-status" id="status-${escapeHtml(c.recommendationId)}">PENDING CREATOR APPROVAL</span>
            </div>
          </div>
        </div>
      </article>`;
    })
    .join('\n');

  const tableRowsHtml = allItems
    .map(
      (i) => `
      <tr data-cls="${i.recommendedMethodCode}" data-pri="${i.priority}">
        <td><strong>${escapeHtml(i.recommendationId)}</strong>${i.batch1Rank ? `<br><span class="b1-badge">Batch 1 #${i.batch1Rank}</span>` : ''}</td>
        <td><strong>${escapeHtml(i.name)}</strong><br><span class="muted">${escapeHtml(i.surface)} · Score ${i.phase1Score}</span></td>
        <td><span class="cls-pill cls-${i.recommendedMethodCode}">${escapeHtml(i.recommendedProductionMethod)}</span><br><span class="muted">provenance: ${i.provenance}</span></td>
        <td><span class="pri-pill pri-${i.priority}">${i.priority}</span></td>
        <td>${escapeHtml(i.requiredAspectRatio)}</td>
        <td>${escapeHtml(i.existingPhotographicInstruction)}</td>
        <td>${escapeHtml(i.requiredReferencePhotographs)}</td>
        <td>${escapeHtml(i.criticalAuthenticityConstraints)}</td>
        <td>${escapeHtml(i.recommendedComposition)}</td>
      </tr>`
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>IDEMO Phase 2A — 109 Reclassification &amp; First 10 Class A Candidates Approval Board</title>
  <style>
    :root {
      --bg: #f6f4ef;
      --paper: #ffffff;
      --ink: #1a1816;
      --muted: #5d574f;
      --line: #e2ddd3;
      --oxblood: #800020;
      --forest: #1f4d3a;
      --slate: #2b435c;
      --amber: #8a5600;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: var(--bg);
      color: var(--ink);
      line-height: 1.5;
    }
    header {
      background: #141210;
      color: #f6f4ef;
      padding: 28px 32px;
      border-bottom: 3px solid var(--oxblood);
    }
    .wrap { max-width: 1480px; margin: 0 auto; padding: 24px 28px 64px; }
    header .eyebrow {
      font-size: 11px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: #d6c5b3;
      font-weight: 700;
    }
    header h1 {
      margin: 6px 0 8px;
      font-size: 26px;
      font-weight: 800;
      letter-spacing: -0.02em;
    }
    header p { margin: 0; color: #cfc9bf; font-size: 14px; max-width: 900px; }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 14px;
      margin-bottom: 28px;
    }
    .sum-card {
      background: var(--paper);
      border: 1px solid var(--line);
      border-radius: 12px;
      padding: 16px 18px;
    }
    .sum-card .num { font-size: 32px; font-weight: 800; color: var(--oxblood); line-height: 1.1; }
    .sum-card .lbl { font-size: 13px; font-weight: 700; margin-top: 6px; }
    .sum-card .sub { font-size: 12px; color: var(--muted); margin-top: 4px; }
    .section-head {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: flex-end;
      gap: 12px;
      margin: 32px 0 16px;
      padding-bottom: 10px;
      border-bottom: 2px solid var(--line);
    }
    .section-head h2 { margin: 0; font-size: 22px; font-weight: 800; }
    .section-head p { margin: 4px 0 0; font-size: 13px; color: var(--muted); }
    .cand-card {
      background: var(--paper);
      border: 1px solid var(--line);
      border-radius: 14px;
      margin-bottom: 22px;
      overflow: hidden;
      box-shadow: 0 2px 10px rgba(26,24,22,0.04);
    }
    .cand-top {
      padding: 16px 20px;
      background: #fbfaf7;
      border-bottom: 1px solid var(--line);
    }
    .cand-title-group { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; align-items: center; }
    .rank-tag { background: var(--oxblood); color: #fff; font-size: 11px; font-weight: 800; padding: 3px 9px; border-radius: 4px; letter-spacing: 0.06em; }
    .id-tag { background: #1a1816; color: #fff; font-size: 11px; font-weight: 700; padding: 3px 9px; border-radius: 4px; }
    .ar-tag { background: #ece8df; color: var(--ink); font-size: 11px; font-weight: 700; padding: 3px 9px; border-radius: 4px; }
    .score-tag { background: #f8ebe8; color: var(--oxblood); font-size: 11px; font-weight: 700; padding: 3px 9px; border-radius: 4px; }
    .cand-top h3 { margin: 0; font-size: 19px; font-weight: 800; }
    .surface-meta { margin: 4px 0 0; font-size: 12px; color: var(--muted); }
    .cand-body {
      display: grid;
      grid-template-columns: 360px 1fr;
      gap: 22px;
      padding: 20px;
    }
    @media (max-width: 960px) { .cand-body { grid-template-columns: 1fr; } }
    .ref-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; font-weight: 800; color: var(--muted); margin-bottom: 8px; }
    .ref-img-wrap {
      width: 100%;
      aspect-ratio: 4 / 3;
      background: #eae6dd;
      border-radius: 10px;
      overflow: hidden;
      border: 1px solid var(--line);
    }
    .ref-img-wrap img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .ref-sec { margin-top: 10px; display: flex; gap: 10px; align-items: center; background: #f7f5f0; padding: 8px; border-radius: 8px; border: 1px solid var(--line); }
    .ref-sec img { width: 88px; height: 62px; object-fit: cover; border-radius: 6px; }
    .ref-sec-lbl { font-size: 11px; font-weight: 700; color: var(--muted); }
    .ref-caption { font-size: 12px; color: var(--muted); margin: 8px 0 0; }
    .brief-block { margin-bottom: 12px; }
    .brief-block h4 { margin: 0 0 4px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); }
    .brief-block p { margin: 0; font-size: 13.5px; }
    .lock-block { background: #f3f7f4; border-left: 3px solid var(--forest); padding: 10px 12px; border-radius: 6px; }
    .forbid-block { background: #fbf4f4; border-left: 3px solid var(--oxblood); padding: 10px 12px; border-radius: 6px; }
    .forbid-block ul { margin: 4px 0 0; padding-left: 18px; font-size: 13px; }
    .brief-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 10px 0; }
    @media (max-width: 680px) { .brief-grid { grid-template-columns: 1fr; } }
    .decision-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      margin-top: 14px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
    .btn-dec {
      border: 1px solid var(--line);
      background: #fff;
      color: var(--ink);
      font-weight: 700;
      font-size: 12px;
      padding: 8px 14px;
      border-radius: 8px;
      cursor: pointer;
      min-height: 40px;
    }
    .btn-dec:hover { background: #f3f0e8; }
    .btn-dec.active-approve { background: var(--forest); color: #fff; border-color: var(--forest); }
    .btn-dec.active-revise { background: var(--amber); color: #fff; border-color: var(--amber); }
    .btn-dec.active-hold { background: var(--oxblood); color: #fff; border-color: var(--oxblood); }
    .dec-status { margin-left: auto; font-size: 11px; font-weight: 800; letter-spacing: 0.06em; color: var(--muted); }
    .export-bar { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
    .btn-primary {
      background: var(--oxblood);
      color: #fff;
      border: none;
      padding: 10px 16px;
      border-radius: 8px;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
    }
    .btn-secondary {
      background: #fff;
      color: var(--ink);
      border: 1px solid var(--line);
      padding: 9px 14px;
      border-radius: 8px;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
    }
    .filters { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; align-items: center; }
    .filters input, .filters select {
      padding: 8px 12px;
      border: 1px solid var(--line);
      border-radius: 8px;
      font-size: 13px;
      background: #fff;
    }
    .table-wrap {
      background: var(--paper);
      border: 1px solid var(--line);
      border-radius: 12px;
      overflow-x: auto;
    }
    table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
    th, td { padding: 10px 12px; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; }
    th { background: #fbfaf7; font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); position: sticky; top: 0; }
    .muted { color: var(--muted); font-size: 11.5px; }
    .b1-badge { display: inline-block; margin-top: 4px; background: var(--oxblood); color: #fff; font-size: 10px; font-weight: 800; padding: 2px 6px; border-radius: 4px; }
    .cls-pill { display: inline-block; font-weight: 700; font-size: 11px; padding: 3px 7px; border-radius: 5px; }
    .cls-A { background: #e8f1fb; color: #164475; }
    .cls-B { background: #e7f4ec; color: #1b5438; }
    .cls-C { background: #f4eefb; color: #542d7c; }
    .cls-D { background: #fbece9; color: #8c2318; }
    .cls-E { background: #fbf3e4; color: #7c4d00; }
    .pri-pill { display: inline-block; font-weight: 800; font-size: 10.5px; padding: 2px 6px; border-radius: 4px; }
    .pri-P1-CRITICAL { background: #800020; color: #fff; }
    .pri-P2-HIGH { background: #eae3d2; color: #4f3a10; }
    .pri-P3-MEDIUM { background: #efefef; color: #444; }
  </style>
</head>
<body>
  <header>
    <div class="eyebrow">IDEMO Editorial Luxury · Phase 2A Governance Deliverable · Zero Production Changes</div>
    <h1>Serbia Visual Media Reclassification (109 Items) &amp; Batch 1 Approval Board</h1>
    <p>Prepared under the Creator’s Phase 2 Revised Premium Photography Acquisition and Generation Policy. No images have been generated and no production data has been modified. Review the 5-Class reclassification and approve the First 10 High-Priority Class A Candidates below.</p>
  </header>

  <main class="wrap">
    <section class="summary-grid">
      <div class="sum-card">
        <div class="num">${summary.summaryByClass.A.count}</div>
        <div class="lbl">Class A — Reference-Based Generation</div>
        <div class="sub">Provenance: <code>ai_generated</code> · 10 P1 candidates queued in Batch 1</div>
      </div>
      <div class="sum-card">
        <div class="num">${summary.summaryByClass.B.count}</div>
        <div class="lbl">Class B — Authentic Photo Enhancement</div>
        <div class="sub">Provenance: <code>enhanced</code> · Existing 1920px–4272px real photos</div>
      </div>
      <div class="sum-card">
        <div class="num">${summary.summaryByClass.C.count}</div>
        <div class="lbl">Class C — Original Editorial Illustration</div>
        <div class="sub">Provenance: <code>illustrative</code> · Multi-stop composite journeys</div>
      </div>
      <div class="sum-card">
        <div class="num">${summary.summaryByClass.D.count}</div>
        <div class="lbl">Class D — Official Provider Photography</div>
        <div class="sub">Provenance: <code>original</code> · 18 medical/clinical + 18 named commercial venues</div>
      </div>
      <div class="sum-card">
        <div class="num">${summary.summaryByClass.E.count}</div>
        <div class="lbl">Class E — Commissioned Shoot Essential</div>
        <div class="sub">Provenance: <code>original</code> · Living UNESCO crafts, apitherapy &amp; Gostuša</div>
      </div>
    </section>

    <div class="section-head">
      <div>
        <h2>First Batch of 10 High-Priority Class A Candidates (For Creator Approval)</h2>
        <p>Every candidate below is anchored on a verified, authorized real photograph already stored in IDEMO’s asset library. Generation begins ONLY after explicit Creator approval.</p>
      </div>
      <div class="export-bar">
        <button type="button" class="btn-secondary" onclick="approveAllBatch1()">Approve All 10</button>
        <button type="button" class="btn-primary" onclick="exportDecisions()">Copy Batch 1 Approval JSON</button>
      </div>
    </div>

    <section id="batch1-list">
      ${batch1CardsHtml}
    </section>

    <div class="section-head">
      <div>
        <h2>Complete Reclassified Register — All ${summary.totalOutstandingItems} Outstanding Serbia Items</h2>
        <p>Full 9-column editorial specification table (also exported to <code>docs/audits/phase2a/phase2a_109_reclassification.csv</code> and <code>.json</code>).</p>
      </div>
    </div>

    <div class="filters">
      <input type="text" id="q" placeholder="Filter by ID, title, or reference..." oninput="filterTable()" style="min-width:260px" />
      <select id="fClass" onchange="filterTable()">
        <option value="">All Classes (109)</option>
        <option value="A">Class A — Reference-based generation (${summary.summaryByClass.A.count})</option>
        <option value="B">Class B — Authentic photo enhancement (${summary.summaryByClass.B.count})</option>
        <option value="C">Class C — Original editorial illustration (${summary.summaryByClass.C.count})</option>
        <option value="D">Class D — Official provider photography (${summary.summaryByClass.D.count})</option>
        <option value="E">Class E — Commissioned photography essential (${summary.summaryByClass.E.count})</option>
      </select>
      <select id="fPri" onchange="filterTable()">
        <option value="">All Priorities</option>
        <option value="P1-CRITICAL">P1-CRITICAL</option>
        <option value="P2-HIGH">P2-HIGH</option>
        <option value="P3-MEDIUM">P3-MEDIUM</option>
      </select>
      <span class="muted" id="rowCount">Showing ${summary.totalOutstandingItems} of ${summary.totalOutstandingItems} items</span>
    </div>

    <div class="table-wrap">
      <table id="regTable">
        <thead>
          <tr>
            <th>ID</th>
            <th>Name</th>
            <th>Recommended Method</th>
            <th>Priority</th>
            <th>Aspect Ratio</th>
            <th>Existing Instruction</th>
            <th>Required Reference Photographs</th>
            <th>Critical Authenticity Constraints</th>
            <th>Recommended Composition</th>
          </tr>
        </thead>
        <tbody>
          ${tableRowsHtml}
        </tbody>
      </table>
    </div>
  </main>

  <script>
    const decisions = {};
    function setDecision(id, val) {
      decisions[id] = val;
      const bar = document.querySelector('.decision-bar[data-cid="' + id + '"]');
      if (bar) {
        bar.querySelectorAll('.btn-dec').forEach(b => b.classList.remove('active-approve','active-revise','active-hold'));
        if (val === 'APPROVE_GENERATION') bar.querySelector('.btn-approve').classList.add('active-approve');
        if (val === 'REVISE_BRIEF') bar.querySelector('.btn-revise').classList.add('active-revise');
        if (val === 'HOLD_OR_RECLASSIFY') bar.querySelector('.btn-hold').classList.add('active-hold');
      }
      const st = document.getElementById('status-' + id);
      if (st) st.textContent = val;
    }
    function approveAllBatch1() {
      document.querySelectorAll('.decision-bar').forEach(b => setDecision(b.dataset.cid, 'APPROVE_GENERATION'));
    }
    function exportDecisions() {
      const payload = {
        phase: 'PHASE_2A_BATCH_1_CREATOR_DECISIONS',
        timestamp: new Date().toISOString(),
        decisions
      };
      const text = JSON.stringify(payload, null, 2);
      navigator.clipboard.writeText(text).then(() => {
        const btn = document.querySelector('.btn-primary');
        const orig = btn.textContent;
        btn.textContent = 'Copied Approval JSON!';
        setTimeout(() => { btn.textContent = orig; }, 2200);
      });
    }
    function filterTable() {
      const q = document.getElementById('q').value.toLowerCase();
      const cls = document.getElementById('fClass').value;
      const pri = document.getElementById('fPri').value;
      const rows = document.querySelectorAll('#regTable tbody tr');
      let vis = 0;
      rows.forEach(r => {
        const matchCls = !cls || r.dataset.cls === cls;
        const matchPri = !pri || r.dataset.pri === pri;
        const matchQ = !q || r.textContent.toLowerCase().includes(q);
        const show = matchCls && matchPri && matchQ;
        r.style.display = show ? '' : 'none';
        if (show) vis++;
      });
      document.getElementById('rowCount').textContent = 'Showing ' + vis + ' of ' + rows.length + ' items';
    }
  </script>
</body>
</html>`;
}

main();
