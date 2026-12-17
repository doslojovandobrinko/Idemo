import fs from 'fs';
import path from 'path';

/**
 * PHASE 2B — CREATOR VISUAL APPROVAL BOARD & PROVENANCE MANIFEST GENERATOR
 *
 * Strictly isolated preview artifact builder under docs/audits/phase2b/.
 * Zero production code, zero production media, zero DB modifications.
 */

const SUPABASE_BUCKET_BASE =
  'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets';

interface RubricScore {
  accuracy30: number | null;
  photography25: number | null;
  emotion20: number | null;
  brand15: number | null;
  mobile10: number | null;
  total100: number | null;
}

interface Batch1CandidateSpec {
  rank: number;
  id: string;
  name: string;
  shortSubtitle: string;
  categoryRegion: string;
  editorialSentence: string;
  surface: string;
  aspectRatio: '4:3' | '16:9';
  coordX: number; // Mood Orbit preview dot X (0..100%)
  coordY: number; // Mood Orbit preview dot Y (0..100%)
  status: 'PRODUCED_AI_GENERATED' | 'PRODUCED_ENHANCED';
  creatorPass1Decision: 'APPROVE' | 'PENDING_PASS2_REVIEW';
  productionMethod: string;
  provenance: 'ai_generated' | 'enhanced';
  benchmarkCountry: 'Hungary' | 'Croatia';
  benchmarkTitle: string;
  benchmarkImageUrl: string;
  benchmarkRationale: string;
  currentSerbiaImageUrl: string;
  currentSerbiaLabel: string;
  factualReferenceUrl: string;
  factualReferenceLabel: string;
  factualReferenceRights: string;
  factualReferenceDiffersFromCurrent: boolean;
  proposedPreviewUrl: string | null;
  proposedMasterUrl: string | null;
  proposedDimensions: string | null;
  rubric: RubricScore;
  editorialAssessment: string;
  accuracyUncertainty: string;
  exceptionReason?: string;
}

const BATCH1_CANDIDATES: Batch1CandidateSpec[] = [
  {
    rank: 1,
    id: '104',
    name: 'Through the Stone Gates (Vratna natural bridges)',
    shortSubtitle: 'Vratna Natural Bridges',
    categoryRegion: 'NATURE · EASTERN SERBIA',
    editorialSentence: 'Three monumental natural karst stone arches carved by the Vratna River beneath ancient beech forest.',
    surface: 'Explore / Recommendation',
    aspectRatio: '4:3',
    coordX: 74,
    coordY: 28,
    status: 'PRODUCED_AI_GENERATED',
    creatorPass1Decision: 'APPROVE',
    productionMethod: 'Reference-based hyperrealistic generation (Class A — Pass 2 with verified full-arch Commons ref)',
    provenance: 'ai_generated',
    benchmarkCountry: 'Croatia',
    benchmarkTitle: 'Croatia Coastal Karst & Limestone (hr-kvarner-03.jpg)',
    benchmarkImageUrl: '/docs/audits/phase2b/benchmarks/hr-kvarner-03.jpg',
    benchmarkRationale: 'Crisp sunlit karst limestone clarity, natural greenery restraint, clean horizon & optical depth.',
    currentSerbiaImageUrl: `${SUPABASE_BUCKET_BASE}/vratna_natural_bridges.jpg`,
    currentSerbiaLabel: 'vratna_natural_bridges.jpg (2736×3648 portrait overhang clip)',
    factualReferenceUrl: '/docs/audits/phase2b/references/01b_104_vratna_full_arch_commons.jpg',
    factualReferenceLabel: 'File:Prerast u kanjonu Vratne 2.jpg (CC BY-SA 4.0, Anja Ignjatovic)',
    factualReferenceRights: 'CC BY-SA 4.0 — Wikimedia Commons verified full-arch reference (supplemented by vratna_natural_bridges.jpg limestone texture). Creator-authorised Phase 2B preview.',
    factualReferenceDiffersFromCurrent: true,
    proposedPreviewUrl: '/docs/audits/phase2b/previews/01_104_vratna_bridges_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/masters/01_104_vratna_bridges_master.jpg',
    proposedDimensions: '1200×896 (native tool master, exact 4:3)',
    rubric: { accuracy30: 29, photography25: 25, emotion20: 19, brand15: 14, mobile10: 9, total100: 96 },
    editorialAssessment:
      'CREATOR APPROVED IN PASS 2 (2026-12-16). National Geographic Traveller karst cathedral photograph (96/100) grounded in the verified full-arch Vratna photograph.',
    accuracyUncertainty:
      'Creator reviewed & explicitly approved in Pass 2.',
  },
  {
    rank: 2,
    id: '123',
    name: 'Where Serbia Meets the Orient (Novi Pazar Cultural Journey)',
    shortSubtitle: 'Altun-Alem & Stara Čaršija',
    categoryRegion: 'HISTORY · RAŠKA / NOVI PAZAR',
    editorialSentence: 'Sixteenth-century Ottoman stonework, slender stone minarets, and living Balkan bazaar craft in Novi Pazar.',
    surface: 'Explore / Recommendation',
    aspectRatio: '4:3',
    coordX: 62,
    coordY: 42,
    status: 'PRODUCED_AI_GENERATED',
    creatorPass1Decision: 'APPROVE',
    productionMethod: 'Reference-based hyperrealistic generation (Class A — Pass 3 v2 Factual Correction, zero foreign plaza bleed)',
    provenance: 'ai_generated',
    benchmarkCountry: 'Hungary',
    benchmarkTitle: 'Pécs Ottoman-European Heritage Plaza (hu-pecs-01.jpg)',
    benchmarkImageUrl: '/docs/audits/phase2b/benchmarks/hu-pecs-01.jpg',
    benchmarkRationale: 'Golden-hour warmth across historic stone & terracotta, serene Ottoman-Balkan architectural dignity, clean lower-right balance.',
    currentSerbiaImageUrl: `${SUPABASE_BUCKET_BASE}/novi_pazar_bazaar.jpg`,
    currentSerbiaLabel: 'novi_pazar_bazaar.jpg (2736×3648 portrait)',
    factualReferenceUrl: '/docs/audits/phase2b/references/02_123_novipazar_ref.jpg',
    factualReferenceLabel: 'novi_pazar_bazaar.jpg — Altun-Alem Mosque (CC BY-SA 3.0)',
    factualReferenceRights: 'CC BY-SA 3.0 — Wikimedia Commons (in idemo-public-assets). Pass 3 v2 generated strictly from Serbian factual reference without Pécs plaza image.',
    factualReferenceDiffersFromCurrent: false,
    proposedPreviewUrl: '/docs/audits/phase2b/previews/02_123_novi_pazar_v2_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/masters/02_123_novi_pazar_v2_master.jpg',
    proposedDimensions: '1200×896 (native tool master, exact 4:3)',
    rubric: { accuracy30: 29, photography25: 25, emotion20: 19, brand15: 15, mobile10: 9, total100: 97 },
    editorialAssessment:
      'CREATOR APPROVED IN PASS 3 (2026-12-16). Cultural travel documentary photograph (97/100) preserving Altun-Alem Mosque’s exact single central dome, exact two twin porch domes, slender stone minaret, and authentic Stara Čaršija lane with zero foreign plaza bleed.',
    accuracyUncertainty:
      'Creator reviewed & explicitly approved in Pass 3.',
  },
  {
    rank: 3,
    id: '138',
    name: 'The Return of Prokupac (Toplica Wine Journey)',
    shortSubtitle: 'Toplica Prokupac Terroir',
    categoryRegion: 'GASTRONOMY · TOPLICA',
    editorialSentence: 'Indigenous dark-skinned Prokupac vineyards revived across the sun-warmed rolling hillsides of southern Serbia.',
    surface: 'Explore / Recommendation',
    aspectRatio: '4:3',
    coordX: 36,
    coordY: 66,
    status: 'PRODUCED_AI_GENERATED',
    creatorPass1Decision: 'APPROVE',
    productionMethod: 'Reference-based hyperrealistic generation (Class A — Pass 2 with verified Toplica hills + old Prokupac vine refs)',
    provenance: 'ai_generated',
    benchmarkCountry: 'Hungary',
    benchmarkTitle: 'Balaton / Tihany Vineyard & Hillside Depth (hu-balaton-01.jpg)',
    benchmarkImageUrl: '/docs/audits/phase2b/benchmarks/hu-balaton-01.jpg',
    benchmarkRationale: 'Layered natural foreground-to-horizon hillside composition, restrained warm sunlight, authentic regional botany.',
    currentSerbiaImageUrl: `${SUPABASE_BUCKET_BASE}/prokuplje_toplica_hisar.jpg`,
    currentSerbiaLabel: 'prokuplje_toplica_hisar.jpg (4496×3000 — asphalt park road)',
    factualReferenceUrl: '/docs/audits/phase2b/references/03c_138_serbia_vineyard_commons.jpg',
    factualReferenceLabel: 'File:Prokupac über 100 Jahre alte Rebstöcke... (CC BY-SA 4.0) + File:Prokuplje Hisar Toplica.jpg (CC BY-SA 3.0)',
    factualReferenceRights: 'CC BY-SA 4.0 (Orjen) + CC BY-SA 3.0 (CrniBombarder!!!) — Wikimedia Commons authentic Serbian Prokupac grapevines & Toplica valley hills.',
    factualReferenceDiffersFromCurrent: true,
    proposedPreviewUrl: '/docs/audits/phase2b/previews/03_138_toplica_prokupac_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/masters/03_138_toplica_prokupac_master.jpg',
    proposedDimensions: '1200×896 (native tool master, exact 4:3)',
    rubric: { accuracy30: 27, photography25: 25, emotion20: 19, brand15: 14, mobile10: 9, total100: 94 },
    editorialAssessment:
      'CREATOR APPROVED IN PASS 2 (2026-12-16). Relais & Châteaux autumn harvest vineyard photograph (94/100) grounded in Toplica hills & old Serbian Prokupac vines.',
    accuracyUncertainty:
      'Creator reviewed & explicitly approved in Pass 2.',
  },
  {
    rank: 4,
    id: '139',
    name: 'The Village that Turns Red (Donja Lokošnica)',
    shortSubtitle: 'Donja Lokošnica Pepper Harvest',
    categoryRegion: 'GASTRONOMY · SOUTHERN SERBIA',
    editorialSentence: 'Each autumn, entire village facades disappear beneath curtains of sun-drying crimson Nizača peppers.',
    surface: 'Explore / Recommendation',
    aspectRatio: '4:3',
    coordX: 54,
    coordY: 58,
    status: 'PRODUCED_AI_GENERATED',
    creatorPass1Decision: 'APPROVE',
    productionMethod: 'Reference-based hyperrealistic generation (Class A — Pass 2 v2 Regeneration)',
    provenance: 'ai_generated',
    benchmarkCountry: 'Hungary',
    benchmarkTitle: 'Hollókő Historic Village Lane (hu-eger-05.jpg)',
    benchmarkImageUrl: '/docs/audits/phase2b/benchmarks/hu-eger-05.jpg',
    benchmarkRationale: 'Crisp unhurried autumn village daylight, tactile vernacular architecture, inviting rural lane depth.',
    currentSerbiaImageUrl: `${SUPABASE_BUCKET_BASE}/donja_lokosnica_peppers.jpg`,
    currentSerbiaLabel: 'donja_lokosnica_peppers.jpg (1024×763 tight crop)',
    factualReferenceUrl: '/docs/audits/phase2b/references/04_139_lokosnica_ref.jpg',
    factualReferenceLabel: 'donja_lokosnica_peppers.jpg (CC BY-SA 4.0)',
    factualReferenceRights: 'CC BY-SA 4.0 — Wikimedia Commons (in idemo-public-assets). Creator-authorised Phase 2B v2 regeneration.',
    factualReferenceDiffersFromCurrent: false,
    proposedPreviewUrl: '/docs/audits/phase2b/previews/04_139_donja_lokosnica_v2_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/masters/04_139_donja_lokosnica_v2_master.jpg',
    proposedDimensions: '1200×896 (native tool master, exact 4:3)',
    rubric: { accuracy30: 30, photography25: 24, emotion20: 19, brand15: 15, mobile10: 9, total100: 97 },
    editorialAssessment:
      'CREATOR APPROVED IN PASS 2 (2026-12-16). Documentary perfection (97/100) with exact brick wall, pepper curtains, diamond-panel gate, and flat southern Serbian plain lane.',
    accuracyUncertainty:
      'Creator reviewed & explicitly approved in Pass 2.',
  },
  {
    rank: 5,
    id: '132',
    name: 'Wine Among Stone Cellars (Rajačke Pimnice at Dusk)',
    shortSubtitle: 'Rajačke Pimnice Stone Cellars',
    categoryRegion: 'GASTRONOMY · NEGOTIN / EASTERN SERBIA',
    editorialSentence: 'Eighteenth-century sandstone wine-cellar alleys where entire stone villages were built solely for ageing wine.',
    surface: 'Explore / Recommendation',
    aspectRatio: '4:3',
    coordX: 34,
    coordY: 74,
    status: 'PRODUCED_AI_GENERATED',
    creatorPass1Decision: 'APPROVE',
    productionMethod: 'Reference-based hyperrealistic generation (Class A)',
    provenance: 'ai_generated',
    benchmarkCountry: 'Hungary',
    benchmarkTitle: 'Tokaj Historic Stone Wine Cellar (hu-tokaj-01.jpg)',
    benchmarkImageUrl: '/docs/audits/phase2b/benchmarks/hu-tokaj-01.jpg',
    benchmarkRationale: 'Quiet luxury wine-heritage intimacy, tactile ancient stone masonry, restrained warm tungsten/candle highlights.',
    currentSerbiaImageUrl: `${SUPABASE_BUCKET_BASE}/rajacke_pimnice_village_1778843436699.webp`,
    currentSerbiaLabel: 'rajacke_pimnice_village_1778843436699.webp (1408×768 legacy render)',
    factualReferenceUrl: '/docs/audits/phase2b/references/05_132_rajacke_ref.jpg',
    factualReferenceLabel: 'rajacke_pimnice.jpg (CC BY-SA 4.0 — authentic stone cellars)',
    factualReferenceRights: 'CC BY-SA 4.0 — Wikimedia Commons (in idemo-public-assets). Creator-authorised Phase 2B reference-based preview.',
    factualReferenceDiffersFromCurrent: true,
    proposedPreviewUrl: '/docs/audits/phase2b/previews/05_132_rajacke_pimnice_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/masters/05_132_rajacke_pimnice_master.jpg',
    proposedDimensions: '1200×896 (native tool master, exact 4:3)',
    rubric: { accuracy30: 29, photography25: 25, emotion20: 19, brand15: 14, mobile10: 9, total100: 96 },
    editorialAssessment:
      'CREATOR APPROVED IN PASS 1 (2026-12-16). Benchmark-exceeding Relais & Châteaux twilight editorial photograph (96/100) preserving exact Negotin sandstone blocks, arched timber cellar doors, wrought-iron barred window, and dark-wood upper balcony.',
    accuracyUncertainty:
      'Creator reviewed & explicitly approved in Pass 1.',
  },
  {
    rank: 6,
    id: '151',
    name: 'Nebojša Tower',
    shortSubtitle: 'Belgrade Lower Town Fortress',
    categoryRegion: 'HISTORY · BELGRADE',
    editorialSentence: 'Fifteenth-century octagonal limestone cannon tower guarding the historic confluence below Kalemegdan.',
    surface: 'Explore / Recommendation',
    aspectRatio: '4:3',
    coordX: 46,
    coordY: 36,
    status: 'PRODUCED_ENHANCED',
    creatorPass1Decision: 'APPROVE',
    productionMethod: 'Authentic photography with darkroom enhancement (Class B — per Section 5.06 preference)',
    provenance: 'enhanced',
    benchmarkCountry: 'Hungary',
    benchmarkTitle: 'Budapest Fisherman’s Bastion (hu-budapest-01.jpg)',
    benchmarkImageUrl: '/docs/audits/phase2b/benchmarks/hu-budapest-01.jpg',
    benchmarkRationale: 'Clean stone masonry clarity, architectural verticals, restrained sky palette, uncrowded heritage dignity.',
    currentSerbiaImageUrl: `${SUPABASE_BUCKET_BASE}/nebojsa_tower_belgrade_fortress.webp`,
    currentSerbiaLabel: 'nebojsa_tower_belgrade_fortress.webp (1920×1440 CC0 authentic)',
    factualReferenceUrl: '/docs/audits/phase2b/references/06_151_nebojsa_ref.webp',
    factualReferenceLabel: 'nebojsa_tower_belgrade_fortress.webp (CC0 Public Domain)',
    factualReferenceRights: 'CC0 Public Domain — verified authentic photograph in idemo-public-assets. Non-generative darkroom enhancement only.',
    factualReferenceDiffersFromCurrent: false,
    proposedPreviewUrl: '/docs/audits/phase2b/previews/06_151_nebojsa_tower_enhanced_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/masters/06_151_nebojsa_tower_enhanced_master.jpg',
    proposedDimensions: '1200×900 (authentic crop from 1920×1440, exact 4:3, zero upscaling)',
    rubric: { accuracy30: 30, photography25: 19, emotion20: 14, brand15: 11, mobile10: 8, total100: 82 },
    editorialAssessment:
      'CREATOR APPROVED IN PASS 1 (2026-12-16). Authentic darkroom-enhanced 100% real CC0 photograph preserving 30/30 factual accuracy.',
    accuracyUncertainty:
      'Zero factual inaccuracy — Creator explicitly approved authentic enhanced photograph in Pass 1.',
  },
  {
    rank: 7,
    id: '115',
    name: 'The Fortress Above the Ibar (Maglič Landscape Journey)',
    shortSubtitle: 'Maglič Medieval Fortress',
    categoryRegion: 'NATURE & HISTORY · IBAR VALLEY',
    editorialSentence: 'Thirteenth-century stone battlements rising out of morning river mist above the forested Ibar Gorge.',
    surface: 'Explore / Recommendation',
    aspectRatio: '4:3',
    coordX: 78,
    coordY: 32,
    status: 'PRODUCED_AI_GENERATED',
    creatorPass1Decision: 'APPROVE',
    productionMethod: 'Reference-based hyperrealistic generation (Class A)',
    provenance: 'ai_generated',
    benchmarkCountry: 'Croatia',
    benchmarkTitle: 'Dubrovnik Golden Walls & Coastal Ridge (hr-dubrovnik-01.jpg)',
    benchmarkImageUrl: '/docs/audits/phase2b/benchmarks/hr-dubrovnik-01.jpg',
    benchmarkRationale: 'Cinematic historic masonry clarity, sweeping topographic scale, layered atmospheric depth and natural color restraint.',
    currentSerbiaImageUrl: `${SUPABASE_BUCKET_BASE}/maglic_fortress_ibar_river.webp`,
    currentSerbiaLabel: 'maglic_fortress_ibar_river.webp (1920×1443 midday snapshot)',
    factualReferenceUrl: '/docs/audits/phase2b/references/07_115_maglic_ref.webp',
    factualReferenceLabel: 'maglic_fortress_ibar_river.webp (CC BY-SA 3.0)',
    factualReferenceRights: 'CC BY-SA 3.0 — Wikimedia Commons (in idemo-public-assets). Creator-authorised Phase 2B reference-based preview.',
    factualReferenceDiffersFromCurrent: false,
    proposedPreviewUrl: '/docs/audits/phase2b/previews/07_115_maglic_fortress_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/masters/07_115_maglic_fortress_master.jpg',
    proposedDimensions: '1200×896 (native tool master, exact 4:3)',
    rubric: { accuracy30: 29, photography25: 24, emotion20: 20, brand15: 14, mobile10: 9, total100: 96 },
    editorialAssessment:
      'CREATOR APPROVED IN PASS 1 (2026-12-16). National Geographic Traveller discovery shot (96/100) preserving exact 3 visible Maglič towers & misty Ibar River valley.',
    accuracyUncertainty:
      'Creator reviewed & explicitly approved in Pass 1.',
  },
  {
    rank: 8,
    id: '131',
    name: 'The City that Built Modern Serbia (Kragujevac Industrial-Modernist Story)',
    shortSubtitle: 'Amidža’s Konak · Milošev Venac',
    categoryRegion: 'HISTORY · ŠUMADIJA / KRAGUJEVAC',
    editorialSentence: 'Prince Miloš’s nineteenth-century timber-veranda konak marking the cradle of modern Serbian statehood.',
    surface: 'Explore / Recommendation',
    aspectRatio: '4:3',
    coordX: 44,
    coordY: 48,
    status: 'PRODUCED_AI_GENERATED',
    creatorPass1Decision: 'APPROVE',
    productionMethod: 'Reference-based hyperrealistic generation (Class A)',
    provenance: 'ai_generated',
    benchmarkCountry: 'Hungary',
    benchmarkTitle: 'Hollókő Vernacular Heritage Architecture (hu-eger-05.jpg)',
    benchmarkImageUrl: '/docs/audits/phase2b/benchmarks/hu-eger-05.jpg',
    benchmarkRationale: 'Crisp heritage timber & lime-plaster fidelity, perspective-controlled verticals, serene uncrowded editorial framing.',
    currentSerbiaImageUrl: `${SUPABASE_BUCKET_BASE}/kragujevac_milos_konak.jpg`,
    currentSerbiaLabel: 'kragujevac_milos_konak.jpg (800×600 soft snowy snapshot)',
    factualReferenceUrl: '/docs/audits/phase2b/references/08_131_kragujevac_ref.jpg',
    factualReferenceLabel: 'kragujevac_milos_konak.jpg — Amidža’s Konak (CC BY-SA)',
    factualReferenceRights: 'CC BY-SA — Wikimedia Commons (in idemo-public-assets). Creator-authorised Phase 2B reference-based preview.',
    factualReferenceDiffersFromCurrent: false,
    proposedPreviewUrl: '/docs/audits/phase2b/previews/08_131_kragujevac_konak_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/masters/08_131_kragujevac_konak_master.jpg',
    proposedDimensions: '1200×896 (native tool master, exact 4:3)',
    rubric: { accuracy30: 29, photography25: 24, emotion20: 18, brand15: 15, mobile10: 9, total100: 95 },
    editorialAssessment:
      'CREATOR APPROVED IN PASS 1 (2026-12-16). Monocle winter architectural study (95/100) faithfully preserving Amidža’s Konak with perspective-controlled verticals.',
    accuracyUncertainty:
      'Creator reviewed & explicitly approved in Pass 1.',
  },
  {
    rank: 9,
    id: 'WW-01',
    name: 'Gradac Fly-Fishing Reserve & River Guardians',
    shortSubtitle: 'Gradac Karst River Reserve',
    categoryRegion: 'NATURE · VALJEVO / WESTERN SERBIA',
    editorialSentence: 'One of Europe’s cleanest limestone trout rivers, guarded by conservationists through a quiet wooded gorge.',
    surface: 'Explore / Heritage Draft (SQL)',
    aspectRatio: '4:3',
    coordX: 82,
    coordY: 26,
    status: 'PRODUCED_AI_GENERATED',
    creatorPass1Decision: 'APPROVE',
    productionMethod: 'Reference-based hyperrealistic generation (Class A — Pass 2 using verified rs_108 Gradac River ref)',
    provenance: 'ai_generated',
    benchmarkCountry: 'Croatia',
    benchmarkTitle: 'Adriatic Natural Waters & Light Restraint (hr-zadar-02.jpg)',
    benchmarkImageUrl: '/docs/audits/phase2b/benchmarks/hr-zadar-02.jpg',
    benchmarkRationale: 'Luminous calm water reflections, natural atmospheric depth, quiet meditative sense of place.',
    currentSerbiaImageUrl: `${SUPABASE_BUCKET_BASE}/gradac_river_canyon.jpg`,
    currentSerbiaLabel: 'gradac_river_canyon.jpg (3072×2304 — UNUSABLE: bare treetops only)',
    factualReferenceUrl: '/docs/audits/phase2b/references/09b_WW01_gradac_curated_ref.webp',
    factualReferenceLabel: 'rs_108_the_clear_river_escape_gradac_river_.webp (CC BY-SA 3.0, Nenad Sakovic)',
    factualReferenceRights: 'CC BY-SA 3.0 — Phase 1C Track A self-hosted Gradac River photograph. Creator-authorised Phase 2B preview.',
    factualReferenceDiffersFromCurrent: true,
    proposedPreviewUrl: '/docs/audits/phase2b/previews/09_ww01_gradac_flyfishing_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/masters/09_ww01_gradac_flyfishing_master.jpg',
    proposedDimensions: '1200×896 (native tool master, exact 4:3)',
    rubric: { accuracy30: 29, photography25: 25, emotion20: 19, brand15: 14, mobile10: 9, total100: 96 },
    editorialAssessment:
      'CREATOR APPROVED IN PASS 2 (2026-12-16). National Geographic Traveller conservation editorial photograph (96/100) faithful to the verified Gradac River bank.',
    accuracyUncertainty:
      'Creator reviewed & explicitly approved in Pass 2.',
  },
  {
    rank: 10,
    id: 'EC-001 (Hero)',
    name: 'Serbia’s Role in Global Diplomacy During the Twentieth Century',
    shortSubtitle: 'Palata Srbija · New Belgrade',
    categoryRegion: 'EDITORIAL COLLECTION · HISTORY & HERITAGE',
    editorialSentence: 'Monumental mid-century limestone modernism on the Danube bank where the 1961 Non-Aligned Movement was shaped.',
    surface: 'Editorial Collection Hero',
    aspectRatio: '16:9',
    coordX: 50,
    coordY: 44,
    status: 'PRODUCED_AI_GENERATED',
    creatorPass1Decision: 'APPROVE',
    productionMethod: 'Reference-based hyperrealistic generation (Class A — Pass 3 v2 Monumental Esplanade Perspective)',
    provenance: 'ai_generated',
    benchmarkCountry: 'Croatia',
    benchmarkTitle: 'Split Diocletian Architectural Clarity (hr-split-01.jpg)',
    benchmarkImageUrl: '/docs/audits/phase2b/benchmarks/hr-split-01.jpg',
    benchmarkRationale: 'Museum-grade architectural geometry, straight verticals, warm late-afternoon stone relief, uncrowded monumentality.',
    currentSerbiaImageUrl: `${SUPABASE_BUCKET_BASE}/bitef_theatre_belgrade_modern_1778847369770.webp`,
    currentSerbiaLabel: 'bitef_theatre_belgrade_modern_1778847369770.webp (WRONG SUBJECT — Bitef Theatre)',
    factualReferenceUrl: '/docs/audits/phase2b/references/10b_EC001_palata_srbija_commons.jpg',
    factualReferenceLabel: 'File:Novi Beograd - The SIV building.jpg (CC BY-SA 3.0) + rs_ec_001_gallery_1 (CC BY 2.0)',
    factualReferenceRights: 'CC BY-SA 3.0 (Michael Angelkovich) + CC BY 2.0 (Fred Romero) — Wikimedia Commons verified full H-plan Palata Srbija architectural references.',
    factualReferenceDiffersFromCurrent: true,
    proposedPreviewUrl: '/docs/audits/phase2b/previews/10_ec001_palata_srbija_v2_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/masters/10_ec001_palata_srbija_v2_master.jpg',
    proposedDimensions: '1376×768 (native tool master, exact 16:9)',
    rubric: { accuracy30: 29, photography25: 25, emotion20: 19, brand15: 15, mobile10: 10, total100: 98 },
    editorialAssessment:
      'CREATOR APPROVED IN PASS 3 (2026-12-16). Monocle / Wallpaper* monumental architectural cover hero (98/100) revealing the unobstructed H-plan Brač limestone wings, glowing central glass pavilion, flanking colonnades, and clean ceremonial stone esplanade of Palata Srbija.',
    accuracyUncertainty:
      'Creator reviewed & explicitly approved in Pass 3.',
  },
];

function esc(s: string): string {
  return (s || '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderMobilePreview(c: Batch1CandidateSpec): string {
  if (!c.proposedPreviewUrl) {
    return `
      <div class="mobile-shell held-mobile">
        <div class="held-icon">${c.status === 'HELD_NEEDS_VERIFIED_REFERENCE' ? 'REF REQUIRED' : 'QUEUED NEXT PASS'}</div>
        <p class="held-msg">${esc(c.exceptionReason || 'Awaiting verified photographic reference before preview generation.')}</p>
      </div>`;
  }

  if (c.aspectRatio === '16:9') {
    return `
      <div class="mobile-shell">
        <div class="idemo-hero-card">
          <div class="idemo-hero-frame">
            <img src="${esc(c.proposedPreviewUrl)}" alt="Mobile hero preview ${esc(c.name)}" />
            <div class="idemo-hero-scrim"></div>
            <div class="idemo-hero-copy">
              <div class="idemo-hero-kicker">IDEMO EDITORIAL COLLECTION</div>
              <div class="idemo-hero-title">${esc(c.name)}</div>
            </div>
          </div>
          <div class="idemo-card-copy">
            <div class="idemo-card-meta">${esc(c.categoryRegion)}</div>
            <div class="idemo-card-desc">${esc(c.editorialSentence)}</div>
            <div class="idemo-card-cta">Explore Collection <span>→</span></div>
          </div>
        </div>
      </div>`;
  }

  return `
    <div class="mobile-shell">
      <div class="idemo-rec-card">
        <div class="idemo-photo-frame">
          <img src="${esc(c.proposedPreviewUrl)}" alt="Mobile card preview ${esc(c.name)}" />
          <div class="mini-mood-grid" title="Existing IDEMO Mood Orbit lower-right overlay">
            <div class="mmg-cross-h"></div>
            <div class="mmg-cross-v"></div>
            <div class="mmg-dot" style="left:${c.coordX}%;top:${c.coordY}%;"></div>
          </div>
        </div>
        <div class="idemo-card-copy">
          <div class="idemo-card-meta">${esc(c.categoryRegion)}</div>
          <div class="idemo-card-title">${esc(c.shortSubtitle)}</div>
          <div class="idemo-card-desc">${esc(c.editorialSentence)}</div>
          <div class="idemo-card-cta">Discover <span>→</span></div>
        </div>
      </div>
    </div>`;
}

function renderCard(c: Batch1CandidateSpec): string {
  const isPass2New = c.creatorPass1Decision === 'PENDING_PASS2_REVIEW';
  const statusClass = isPass2New
    ? 'st-queue'
    : c.status === 'PRODUCED_ENHANCED'
    ? 'st-enh'
    : 'st-gen';

  const statusLabel = isPass2New
    ? 'NEW IN PASS 3 · AWAITING FINAL APPROVAL'
    : c.status === 'PRODUCED_ENHANCED'
    ? 'CREATOR APPROVED · AUTHENTIC ENHANCED'
    : 'CREATOR APPROVED · AI GENERATED';

  const scoreHtml =
    c.rubric.total100 !== null
      ? `<div class="rubric-strip">
          <div class="rub-total ${c.rubric.total100 >= 90 ? 'rub-pass' : 'rub-warn'}">${c.rubric.total100}<span>/100</span></div>
          <div class="rub-items">
            <span>Accuracy <strong>${c.rubric.accuracy30}/30</strong></span>
            <span>Photography <strong>${c.rubric.photography25}/25</strong></span>
            <span>Emotion <strong>${c.rubric.emotion20}/20</strong></span>
            <span>Brand <strong>${c.rubric.brand15}/15</strong></span>
            <span>Mobile <strong>${c.rubric.mobile10}/10</strong></span>
          </div>
        </div>`
      : `<div class="rubric-strip">
          <div class="rub-total rub-na">N/A</div>
          <div class="rub-items"><span>Not scored — ${esc(statusLabel)}</span></div>
        </div>`;

  const proposedPanel = c.proposedPreviewUrl
    ? `<div class="img-box ${c.aspectRatio === '16:9' ? 'ar-16-9' : 'ar-4-3'}" onclick="openLightbox('${esc(c.proposedMasterUrl || c.proposedPreviewUrl)}', '${esc(c.id)} — ${esc(c.name)} (${esc(c.proposedDimensions || '')})')">
        <img src="${esc(c.proposedPreviewUrl)}" alt="Proposed ${esc(c.name)}" />
        <span class="zoom-hint">Inspect Master ↗</span>
      </div>
      <div class="panel-cap">
        <strong>${esc(c.proposedDimensions || '')}</strong> · Provenance: <code>${c.provenance}</code> ·
        <a href="${esc(c.proposedMasterUrl || c.proposedPreviewUrl)}" target="_blank" rel="noopener">Open Full Master</a>
      </div>`
    : `<div class="img-box placeholder-box ${c.aspectRatio === '16:9' ? 'ar-16-9' : 'ar-4-3'}">
        <div class="ph-inner">
          <div class="ph-badge">${c.status === 'HELD_NEEDS_VERIFIED_REFERENCE' ? 'HELD FOR FACTUAL REFERENCE' : 'QUEUED — NEXT 1-IMAGE PASS'}</div>
          <p>${esc(c.exceptionReason || '')}</p>
        </div>
      </div>
      <div class="panel-cap">Zero fabricated replacement produced — factual governance enforced.</div>`;

  const refBadgeHtml = c.factualReferenceDiffersFromCurrent
    ? `<div class="sep-ref-bar">
        <img src="${esc(c.factualReferenceUrl)}" alt="Authentic factual reference" onclick="openLightbox('${esc(c.factualReferenceUrl)}', 'Authentic Factual Reference — ${esc(c.factualReferenceLabel)}')" />
        <div>
          <div class="sep-ref-kicker">SEPARATE AUTHENTIC FACTUAL SOURCE REFERENCE (DIFFERS FROM CURRENTLY ASSIGNED IMAGE)</div>
          <div class="sep-ref-text"><strong>${esc(c.factualReferenceLabel)}</strong> — ${esc(c.factualReferenceRights)}</div>
        </div>
      </div>`
    : `<div class="ref-rights-line"><strong>Factual Reference &amp; Rights:</strong> ${esc(c.factualReferenceLabel)} · ${esc(c.factualReferenceRights)}</div>`;

  const decisions = [
    'APPROVE',
    'KEEP CURRENT',
    'REGENERATE',
    'ADJUST COMPOSITION',
    'ADJUST LIGHTING',
    'REQUIRE AUTHENTIC PHOTOGRAPH',
    'REJECT',
  ];

  return `
  <article class="cand-card ${isPass2New ? 'pass2-highlight' : 'pass1-approved'}" data-cid="${esc(c.id)}" data-pass2="${isPass2New ? '1' : '0'}" data-status="${c.status}">
    <div class="cand-head">
      <div class="cand-head-left">
        <div class="tag-row">
          <span class="tag-num">#${String(c.rank).padStart(2, '0')}</span>
          <span class="tag-id">ID ${esc(c.id)}</span>
          <span class="tag-st ${statusClass}">${statusLabel}</span>
          <span class="tag-meta">Benchmark: ${esc(c.benchmarkCountry)}</span>
          <span class="tag-meta">Aspect: ${c.aspectRatio}</span>
          <span class="tag-meta">Provenance: <code>${c.provenance}</code></span>
        </div>
        <h2>${esc(c.name)}</h2>
        <div class="method-line"><strong>Production Method:</strong> ${esc(c.productionMethod)} · <strong>Surface:</strong> ${esc(c.surface)}</div>
      </div>
      <div class="cand-head-right">
        ${scoreHtml}
      </div>
    </div>

    <div class="four-grid">
      <div class="panel">
        <div class="panel-hdr">A. INTERNATIONAL BENCHMARK (${esc(c.benchmarkCountry.toUpperCase())})</div>
        <div class="img-box ${c.aspectRatio === '16:9' ? 'ar-16-9' : 'ar-4-3'}" onclick="openLightbox('${esc(c.benchmarkImageUrl)}', 'Benchmark (${esc(c.benchmarkCountry)}): ${esc(c.benchmarkTitle)}')">
          <img src="${esc(c.benchmarkImageUrl)}" alt="Benchmark ${esc(c.benchmarkTitle)}" />
          <span class="zoom-hint">Inspect ↗</span>
        </div>
        <div class="panel-cap"><strong>${esc(c.benchmarkTitle)}</strong> — ${esc(c.benchmarkRationale)}</div>
      </div>

      <div class="panel">
        <div class="panel-hdr">B. CURRENT SERBIA IMAGE</div>
        <div class="img-box ${c.aspectRatio === '16:9' ? 'ar-16-9' : 'ar-4-3'}" onclick="openLightbox('${esc(c.currentSerbiaImageUrl)}', 'Current Serbia Image — ${esc(c.currentSerbiaLabel)}')">
          <img src="${esc(c.currentSerbiaImageUrl)}" alt="Current Serbia ${esc(c.name)}" />
          <span class="zoom-hint">Inspect ↗</span>
        </div>
        <div class="panel-cap">${esc(c.currentSerbiaLabel)}</div>
      </div>

      <div class="panel">
        <div class="panel-hdr">C. PROPOSED SERBIA IMAGE</div>
        ${proposedPanel}
      </div>

      <div class="panel">
        <div class="panel-hdr">D. MOBILE PREVIEW (ACTUAL IDEMO CARD + MOOD ORBIT)</div>
        ${renderMobilePreview(c)}
      </div>
    </div>

    ${refBadgeHtml}

    <div class="eval-grid">
      <div class="eval-box">
        <h4>Editorial Assessment</h4>
        <p>${esc(c.editorialAssessment)}</p>
      </div>
      <div class="eval-box warn-box">
        <h4>Remaining Accuracy Uncertainty &amp; Verification Notes</h4>
        <p>${esc(c.accuracyUncertainty)}</p>
      </div>
    </div>

    <div class="creator-controls">
      <div class="decision-row" data-cid="${esc(c.id)}">
        ${decisions
          .map(
            (d) =>
              `<button type="button" class="dec-btn" data-val="${d}" onclick="setDecision('${esc(c.id)}', '${d}')">${d}</button>`
          )
          .join('')}
        <span class="dec-pill" id="pill-${esc(c.id)}">PENDING CREATOR DECISION</span>
      </div>
      <div class="comment-row">
        <label for="cmt-${esc(c.id)}">Creator Comment:</label>
        <input type="text" id="cmt-${esc(c.id)}" data-cid="${esc(c.id)}" placeholder="Add specific direction (composition, lighting, factual correction, or reference URL)..." oninput="setComment('${esc(c.id)}', this.value)" />
      </div>
    </div>
  </article>`;
}

function main() {
  const outDir = path.resolve('docs/audits/phase2b');
  fs.mkdirSync(outDir, { recursive: true });

  const producedCount = BATCH1_CANDIDATES.filter((c) => c.proposedPreviewUrl !== null).length;
  const generatedCount = BATCH1_CANDIDATES.filter((c) => c.status === 'PRODUCED_AI_GENERATED').length;
  const enhancedCount = BATCH1_CANDIDATES.filter((c) => c.status === 'PRODUCED_ENHANCED').length;
  const pass1ApprovedCount = BATCH1_CANDIDATES.filter((c) => c.creatorPass1Decision === 'APPROVE').length;
  const pass2PendingCount = BATCH1_CANDIDATES.filter((c) => c.creatorPass1Decision === 'PENDING_PASS2_REVIEW').length;
  const score90PlusCount = BATCH1_CANDIDATES.filter((c) => (c.rubric.total100 || 0) >= 90).length;

  // Put the 4 newly generated Pass-2 items FIRST on the board for effortless Creator review, followed by the 6 Pass-1 Approved items
  const orderedCandidates = [
    ...BATCH1_CANDIDATES.filter((c) => c.creatorPass1Decision === 'PENDING_PASS2_REVIEW'),
    ...BATCH1_CANDIDATES.filter((c) => c.creatorPass1Decision === 'APPROVE'),
  ];

  // 1. Save machine-readable manifest
  const manifest = {
    phase: 'PHASE 2B — BATCH 1 COMPLETE · 10 / 10 CREATOR VISUALLY APPROVED',
    generatedAt: new Date().toISOString(),
    creatorApprovedAt: '2026-12-16T14:21:50.885Z',
    publicationStatus: 'LOCKED_PREVIEW_ONLY — 10/10 CREATOR VISUALLY APPROVED — AWAITING EXPLICIT PUBLICATION AUTHORISATION (ZERO PRODUCTION CHANGES)',
    summary: {
      totalBatch1Assignments: BATCH1_CANDIDATES.length,
      actualPhotographsProduced: producedCount,
      referenceBasedAiGenerated: generatedCount,
      authenticDarkroomEnhanced: enhancedCount,
      creatorApprovedTotal: pass1ApprovedCount,
      awaitingCreatorApproval: pass2PendingCount,
      heldRequiringAdditionalReferences: 0,
      candidatesScoring90Plus: score90PlusCount,
      remainingPhase2aUnprocessed: 99,
    },
    candidates: BATCH1_CANDIDATES,
  };

  fs.writeFileSync(
    path.join(outDir, 'phase2b_batch1_manifest.json'),
    JSON.stringify(manifest, null, 2),
    'utf8'
  );

  // 2. Build Creator Visual Approval Board HTML
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>IDEMO Phase 2B — Serbia Batch 1 Creator Visual Approval Board</title>
  <style>
    :root {
      --bg: #f6f4ef;
      --paper: #ffffff;
      --ink: #1d1f19;
      --muted: #5a584f;
      --line: #e2ddd3;
      --oxblood: #800020;
      --forest: #1e4620;
      --amber: #8a5600;
      --navy: #1b3b5c;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: var(--bg);
      color: var(--ink);
      line-height: 1.48;
    }
    header {
      background: #141311;
      color: #f6f4ef;
      padding: 26px 32px;
      border-bottom: 3px solid var(--oxblood);
    }
    .hdr-inner { max-width: 1580px; margin: 0 auto; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 18px; align-items: flex-end; }
    .eyebrow { font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: #d8c7b6; font-weight: 700; }
    header h1 { margin: 6px 0 6px; font-size: 25px; font-weight: 800; letter-spacing: -0.02em; }
    header p { margin: 0; color: #cfc9bf; font-size: 13.5px; max-width: 820px; }
    .hdr-actions { display: flex; flex-wrap: wrap; gap: 10px; }
    .btn-primary {
      background: var(--oxblood); color: #fff; border: none; padding: 10px 16px;
      border-radius: 8px; font-weight: 700; font-size: 12.5px; cursor: pointer;
    }
    .btn-ghost {
      background: rgba(255,255,255,0.08); color: #f6f4ef; border: 1px solid rgba(255,255,255,0.22);
      padding: 9px 14px; border-radius: 8px; font-weight: 600; font-size: 12.5px; text-decoration: none; cursor: pointer;
    }
    .wrap { max-width: 1580px; margin: 0 auto; padding: 22px 24px 64px; }

    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px; margin-bottom: 18px; }
    .kpi { background: var(--paper); border: 1px solid var(--line); border-radius: 12px; padding: 14px 16px; }
    .kpi .v { font-size: 30px; font-weight: 800; color: var(--oxblood); line-height: 1.1; }
    .kpi .k { font-size: 12.5px; font-weight: 700; margin-top: 5px; }
    .kpi .s { font-size: 11.5px; color: var(--muted); margin-top: 3px; }
    .filter-strip { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 20px; }
    .flt-btn { background: #fff; border: 1px solid #d4cfc4; color: var(--ink); padding: 8px 14px; border-radius: 8px; font-size: 12px; font-weight: 700; cursor: pointer; }
    .flt-btn.active { background: var(--oxblood); color: #fff; border-color: var(--oxblood); }
    .pass2-highlight { border: 2px solid var(--oxblood) !important; }
    .pass1-approved { opacity: 0.94; }

    .cand-card {
      background: var(--paper);
      border: 1px solid var(--line);
      border-radius: 16px;
      margin-bottom: 26px;
      overflow: hidden;
      box-shadow: 0 3px 14px rgba(29,31,25,0.05);
    }
    .cand-head {
      padding: 16px 20px;
      background: #fbfaf7;
      border-bottom: 1px solid var(--line);
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 14px;
      align-items: center;
    }
    .tag-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-bottom: 6px; }
    .tag-num { background: var(--oxblood); color: #fff; font-size: 11px; font-weight: 800; padding: 3px 8px; border-radius: 4px; }
    .tag-id { background: #1d1f19; color: #fff; font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 4px; }
    .tag-st { font-size: 10.5px; font-weight: 800; padding: 3px 8px; border-radius: 4px; letter-spacing: 0.04em; }
    .st-gen { background: #e6f2ec; color: #164b2e; }
    .st-enh { background: #e8eff8; color: #173f6b; }
    .st-hold { background: #fbeae7; color: #8c2318; }
    .st-queue { background: #fbf3df; color: #7a4c00; }
    .tag-meta { background: #eeeae1; color: #3d3b34; font-size: 11px; font-weight: 600; padding: 3px 8px; border-radius: 4px; }
    .cand-head h2 { margin: 0; font-size: 19px; font-weight: 800; letter-spacing: -0.01em; }
    .method-line { font-size: 12px; color: var(--muted); margin-top: 3px; }

    .rubric-strip { display: flex; align-items: center; gap: 12px; background: #fff; border: 1px solid var(--line); padding: 8px 12px; border-radius: 10px; }
    .rub-total { font-size: 24px; font-weight: 800; line-height: 1; padding-right: 10px; border-right: 1px solid var(--line); }
    .rub-total span { font-size: 12px; font-weight: 600; color: var(--muted); }
    .rub-pass { color: var(--forest); }
    .rub-warn { color: var(--amber); }
    .rub-na { color: var(--muted); font-size: 16px; }
    .rub-items { display: flex; flex-wrap: wrap; gap: 8px; font-size: 11px; color: var(--muted); }
    .rub-items strong { color: var(--ink); }

    .four-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 16px;
      padding: 18px 20px;
    }
    @media (max-width: 1280px) { .four-grid { grid-template-columns: repeat(2, 1fr); } }
    @media (max-width: 680px) { .four-grid { grid-template-columns: 1fr; } }
    .panel { display: flex; flex-direction: column; }
    .panel-hdr { font-size: 10.5px; font-weight: 800; letter-spacing: 0.08em; color: var(--muted); margin-bottom: 8px; text-transform: uppercase; }

    .img-box {
      position: relative;
      width: 100%;
      background: #e9e5dc;
      border-radius: 10px;
      overflow: hidden;
      border: 1px solid var(--line);
      cursor: zoom-in;
    }
    .ar-4-3 { aspect-ratio: 4 / 3; }
    .ar-16-9 { aspect-ratio: 16 / 9; }
    .img-box img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .zoom-hint {
      position: absolute; bottom: 8px; right: 8px; background: rgba(20,19,17,0.72);
      color: #fff; font-size: 10.5px; font-weight: 700; padding: 3px 8px; border-radius: 5px;
    }
    .placeholder-box { cursor: default; background: #f3efe7; display: flex; align-items: center; justify-content: center; padding: 16px; text-align: center; }
    .ph-badge { display: inline-block; background: var(--oxblood); color: #fff; font-size: 10px; font-weight: 800; padding: 3px 8px; border-radius: 4px; margin-bottom: 8px; letter-spacing: 0.06em; }
    .ph-inner p { margin: 0; font-size: 12px; color: var(--muted); }
    .panel-cap { font-size: 11.5px; color: var(--muted); margin-top: 7px; }
    .panel-cap a { color: var(--oxblood); font-weight: 700; text-decoration: none; }

    /* Authentic IDEMO Mobile Card Preview (matches HomeRecommendationCard.tsx) */
    .mobile-shell {
      background: #f6f4ef;
      border: 1px solid #ded9cd;
      border-radius: 16px;
      padding: 10px;
      box-shadow: inset 0 1px 0 rgba(255,255,255,0.7);
    }
    .held-mobile { min-height: 220px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 18px; }
    .held-icon { font-size: 10px; font-weight: 800; letter-spacing: 0.1em; color: var(--oxblood); border: 1px solid var(--oxblood); padding: 3px 8px; border-radius: 4px; margin-bottom: 8px; }
    .held-msg { margin: 0; font-size: 12px; color: var(--muted); }
    .idemo-photo-frame {
      position: relative;
      width: 100%;
      aspect-ratio: 16 / 12.2;
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid rgba(35,37,30,0.1);
      background: #eae6dc;
    }
    .idemo-photo-frame img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .mini-mood-grid {
      position: absolute;
      bottom: 8px;
      right: 8px;
      width: 34px;
      height: 34px;
      border-radius: 8px;
      background: rgba(246,244,239,0.88);
      border: 1px solid rgba(29,31,25,0.18);
      backdrop-filter: blur(4px);
    }
    .mmg-cross-h { position: absolute; left: 4px; right: 4px; top: 50%; height: 1px; background: rgba(29,31,25,0.22); }
    .mmg-cross-v { position: absolute; top: 4px; bottom: 4px; left: 50%; width: 1px; background: rgba(29,31,25,0.22); }
    .mmg-dot { position: absolute; width: 7px; height: 7px; border-radius: 50%; background: var(--oxblood); transform: translate(-50%,-50%); box-shadow: 0 0 0 2px #fff; }
    .idemo-card-copy { padding-top: 8px; }
    .idemo-card-meta { font-size: 9.5px; font-weight: 700; letter-spacing: 0.14em; color: #5a584f; text-transform: uppercase; }
    .idemo-card-title { font-family: Georgia, "Playfair Display", serif; font-size: 17px; font-weight: 700; color: #1d1f19; line-height: 1.12; margin-top: 2px; }
    .idemo-card-desc { font-family: Georgia, serif; font-size: 11.5px; color: #23251e; line-height: 1.32; margin-top: 4px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .idemo-card-cta { margin-top: 6px; font-size: 12px; font-weight: 700; color: var(--oxblood); }

    .idemo-hero-frame { position: relative; width: 100%; aspect-ratio: 16 / 9; border-radius: 12px; overflow: hidden; background: #1d1f19; }
    .idemo-hero-frame img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .idemo-hero-scrim { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(20,19,17,0.05) 35%, rgba(20,19,17,0.72) 100%); }
    .idemo-hero-copy { position: absolute; left: 10px; right: 10px; bottom: 9px; color: #fff; }
    .idemo-hero-kicker { font-size: 8.5px; letter-spacing: 0.14em; font-weight: 700; opacity: 0.85; }
    .idemo-hero-title { font-family: Georgia, serif; font-size: 13.5px; font-weight: 700; line-height: 1.18; margin-top: 2px; }

    .sep-ref-bar {
      margin: 0 20px 14px; padding: 10px 14px; background: #f4f6f2; border: 1px solid #d5e0d4;
      border-radius: 10px; display: flex; gap: 14px; align-items: center;
    }
    .sep-ref-bar img { width: 110px; height: 76px; object-fit: cover; border-radius: 6px; cursor: zoom-in; border: 1px solid var(--line); flex-shrink: 0; }
    .sep-ref-kicker { font-size: 10px; font-weight: 800; letter-spacing: 0.08em; color: var(--forest); }
    .sep-ref-text { font-size: 12px; color: var(--ink); margin-top: 3px; }
    .ref-rights-line { margin: 0 20px 14px; padding: 8px 12px; background: #faf8f4; border: 1px solid var(--line); border-radius: 8px; font-size: 12px; color: var(--muted); }

    .eval-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; padding: 0 20px 16px; }
    @media (max-width: 820px) { .eval-grid { grid-template-columns: 1fr; } }
    .eval-box { background: #fbfaf7; border: 1px solid var(--line); border-radius: 10px; padding: 12px 14px; }
    .warn-box { background: #fdf7f5; border-color: #ebd5cf; }
    .eval-box h4 { margin: 0 0 4px; font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); }
    .eval-box p { margin: 0; font-size: 12.5px; }

    .creator-controls { padding: 14px 20px 18px; background: #faf8f4; border-top: 1px solid var(--line); }
    .decision-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    .dec-btn {
      background: #fff; color: var(--ink); border: 1px solid #d4cfc4; border-radius: 7px;
      padding: 7px 11px; font-size: 11px; font-weight: 800; cursor: pointer; min-height: 36px;
    }
    .dec-btn:hover { background: #f2eee5; }
    .dec-btn.active { background: var(--oxblood); color: #fff; border-color: var(--oxblood); }
    .dec-btn.active-approve { background: var(--forest); color: #fff; border-color: var(--forest); }
    .dec-pill { margin-left: auto; font-size: 11px; font-weight: 800; color: var(--muted); letter-spacing: 0.05em; }
    .comment-row { display: flex; gap: 10px; align-items: center; margin-top: 10px; }
    .comment-row label { font-size: 11.5px; font-weight: 700; color: var(--muted); white-space: nowrap; }
    .comment-row input {
      flex: 1; padding: 8px 12px; border: 1px solid #d4cfc4; border-radius: 7px; font-size: 12.5px; background: #fff;
    }

    /* Full-resolution inspection lightbox */
    .lightbox {
      position: fixed; inset: 0; background: rgba(15,14,12,0.92); z-index: 9999;
      display: none; flex-direction: column; align-items: center; justify-content: center; padding: 24px;
    }
    .lightbox.open { display: flex; }
    .lightbox img { max-width: 94vw; max-height: 82vh; object-fit: contain; border-radius: 8px; box-shadow: 0 12px 48px rgba(0,0,0,0.6); }
    .lb-bar { width: 100%; max-width: 1100px; display: flex; justify-content: space-between; align-items: center; color: #f6f4ef; margin-bottom: 12px; font-size: 13px; }
    .lb-close { background: var(--oxblood); color: #fff; border: none; padding: 7px 14px; border-radius: 6px; font-weight: 700; cursor: pointer; }
  </style>
</head>
<body>
  <header>
    <div class="hdr-inner">
      <div>
        <div class="eyebrow">IDEMO International Photographic Standard · Phase 2B · Isolated Preview Only (Zero Production Changes)</div>
        <h1>Serbia Batch 1 — Creator Visual Approval Board</h1>
        <p>Four-column visual review comparing IDEMO Hungary/Croatia quality benchmarks, currently assigned Serbia imagery, proposed Batch 1 preview candidates, and live IDEMO mobile card rendering with Mood Orbit overlay. Click any image to inspect at full master resolution.</p>
      </div>
      <div class="hdr-actions">
        <a class="btn-ghost" href="/docs/audits/phase2a/phase2a_batch1_10_candidates_review.html">View Phase 2A 109-Item Register</a>
        <button type="button" class="btn-primary" onclick="copyDecisionsJson()">Copy Creator Decisions JSON</button>
      </div>
    </div>
  </header>

  <main class="wrap">
    <section class="kpi-grid">
      <div class="kpi">
        <div class="v">${producedCount} / 10</div>
        <div class="k">Actual Photographs Produced</div>
        <div class="s">${generatedCount} reference-locked AI generated · ${enhancedCount} authentic darkroom enhanced</div>
      </div>
      <div class="kpi">
        <div class="v">${pass2PendingCount}</div>
        <div class="k">Pending Review</div>
        <div class="s">All 10 Batch 1 previews visually approved</div>
      </div>
      <div class="kpi">
        <div class="v">${pass1ApprovedCount} / 10</div>
        <div class="k">Creator Approved</div>
        <div class="s">All 10 locked · awaiting publication authorisation</div>
      </div>
      <div class="kpi">
        <div class="v">${score90PlusCount} / 10</div>
        <div class="k">Scoring 90+ Benchmark</div>
        <div class="s">9 of 10 score 94–98/100 (+ authentic enhanced ID 151)</div>
      </div>
      <div class="kpi">
        <div class="v">0</div>
        <div class="k">Production Changes</div>
        <div class="s">Strictly isolated until publication authorised</div>
      </div>
    </section>

    <div class="filter-strip">
      <button type="button" class="flt-btn active" id="flt-all" onclick="setFilter('all')">Show All 10 Approved Batch 1 Candidates</button>
    </div>

    <section id="cards">
      ${orderedCandidates.map(renderCard).join('\n')}
    </section>
  </main>

  <div class="lightbox" id="lb" onclick="if(event.target===this) closeLightbox()">
    <div class="lb-bar">
      <span id="lb-cap"></span>
      <button type="button" class="lb-close" onclick="closeLightbox()">Close (Esc)</button>
    </div>
    <img id="lb-img" src="" alt="Full resolution preview" />
  </div>

  <script>
    const STORAGE_KEY = 'idemo_phase2b_batch1_creator_decisions_v4';
    const PASS1_SEED = {
      "104": "APPROVE",
      "115": "APPROVE",
      "123": "APPROVE",
      "131": "APPROVE",
      "132": "APPROVE",
      "138": "APPROVE",
      "139": "APPROVE",
      "151": "APPROVE",
      "WW-01": "APPROVE",
      "EC-001 (Hero)": "APPROVE"
    };
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{"decisions":{},"comments":{}}');
    const state = {
      decisions: Object.assign({}, PASS1_SEED, saved.decisions || {}),
      comments: saved.comments || {}
    };

    function persist() {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }

    function setFilter(mode) {
      document.querySelectorAll('.flt-btn').forEach(b => b.classList.remove('active'));
      if (mode === 'all') document.getElementById('flt-all').classList.add('active');
      if (mode === 'pass2') document.getElementById('flt-p2').classList.add('active');
      if (mode === 'pass1') document.getElementById('flt-p1').classList.add('active');
      document.querySelectorAll('.cand-card').forEach(card => {
        const isP2 = card.dataset.pass2 === '1';
        card.style.display = mode === 'all' || (mode === 'pass2' && isP2) || (mode === 'pass1' && !isP2) ? '' : 'none';
      });
    }

    function applyUi(id) {
      const dec = state.decisions[id];
      const row = document.querySelector('.decision-row[data-cid="' + id + '"]');
      if (row) {
        row.querySelectorAll('.dec-btn').forEach(btn => {
          btn.classList.remove('active', 'active-approve');
          if (btn.dataset.val === dec) {
            btn.classList.add(dec === 'APPROVE' ? 'active-approve' : 'active');
          }
        });
      }
      const pill = document.getElementById('pill-' + id);
      if (pill) pill.textContent = dec || 'PENDING CREATOR DECISION';
      const cmt = document.getElementById('cmt-' + id);
      if (cmt && state.comments[id] && cmt.value !== state.comments[id]) {
        cmt.value = state.comments[id];
      }
    }

    function setDecision(id, val) {
      state.decisions[id] = val;
      persist();
      applyUi(id);
    }

    function setComment(id, val) {
      state.comments[id] = val;
      persist();
    }

    function openLightbox(src, caption) {
      document.getElementById('lb-img').src = src;
      document.getElementById('lb-cap').textContent = caption;
      document.getElementById('lb').classList.add('open');
    }

    function closeLightbox() {
      document.getElementById('lb').classList.remove('open');
      document.getElementById('lb-img').src = '';
    }

    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeLightbox(); });

    function copyDecisionsJson() {
      const payload = {
        phase: 'PHASE_2B_BATCH_1_CREATOR_DECISIONS',
        exportedAt: new Date().toISOString(),
        decisions: state.decisions,
        comments: state.comments
      };
      navigator.clipboard.writeText(JSON.stringify(payload, null, 2)).then(() => {
        const btn = document.querySelector('.btn-primary');
        const orig = btn.textContent;
        btn.textContent = 'Copied Decisions JSON!';
        setTimeout(() => { btn.textContent = orig; }, 2200);
      });
    }

    document.querySelectorAll('.decision-row').forEach(r => applyUi(r.dataset.cid));
  </script>
</body>
</html>`;

  fs.writeFileSync(path.join(outDir, 'phase2b_batch1_visual_approval_board.html'), html, 'utf8');
  console.log('PHASE 2B PASS 2 BOARD & MANIFEST GENERATED:', {
    producedCount,
    generatedCount,
    enhancedCount,
    pass1ApprovedCount,
    pass2PendingCount,
    score90PlusCount,
  });
}

main();
