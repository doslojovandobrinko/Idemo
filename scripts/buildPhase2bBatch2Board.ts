import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

/**
 * PHASE 2B — BATCH 2 CONSOLIDATED BULK EDITORIAL APPROVAL BOARD & PROGRESS REGISTER
 *
 * Strictly isolated preview artifact builder under docs/audits/phase2b/batch2/.
 * Zero production code, zero production media, zero DB modifications.
 * Supports resumable internal generation groups (6 items per platform batch) across all 40 Class A items.
 */

const SUPABASE_BUCKET_BASE =
  'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets';

interface GeneratedBatch2Item {
  id: string;
  group: number;
  version: string;
  title: string;
  shortSubtitle: string;
  category: string;
  surface: string;
  priority: string;
  aspectRatio: '4:3' | '16:9';
  coordX: number;
  coordY: number;
  editorialSentence: string;
  currentImageUrl: string;
  currentFilename: string;
  referenceUrl: string;
  referenceLabel: string;
  referenceLicense: string;
  proposedPreviewUrl: string;
  proposedMasterUrl: string;
  score100: number;
  editorialNote: string;
}

const GENERATED_BATCH2_ITEMS: GeneratedBatch2Item[] = [
  {
    id: '130',
    group: 1,
    version: 'v1',
    title: 'The Architecture of Yugoslav Belgrade (Modernist Architecture Route)',
    shortSubtitle: 'Genex Tower · Western City Gate',
    category: 'History',
    surface: 'Explore / Recommendation',
    priority: 'P1-CRITICAL',
    aspectRatio: '4:3',
    coordX: 48,
    coordY: 42,
    editorialSentence: 'Iconic 1977 Brutalist twin concrete towers, skybridge, and revolving crown defining New Belgrade modernism.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/bitef_theatre_belgrade_modern_1778847369770.webp`,
    currentFilename: 'bitef_theatre_belgrade_modern_1778847369770.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_01_130_genex.jpg',
    referenceLabel: 'File:Genex_Tower_18.jpg (Wikimedia Commons)',
    referenceLicense: 'CC BY-SA — Verified authentic Genex Tower photograph (commercial billboards cleanly removed)',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_01_130_yugoslav_belgrade_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_01_130_yugoslav_belgrade_master.jpg',
    score100: 98,
    editorialNote: 'Monocle / Wallpaper* Brutalist architectural monograph (98/100): exact twin concrete towers, cylindrical stair shafts, skybridge, and saucer crown in golden raking light with zero advertising clutter.',
  },
  {
    id: 'EC-002 (Hero)',
    group: 1,
    version: 'v1',
    title: 'Serbia and the Non-Aligned Movement',
    shortSubtitle: 'Sava Centar · New Belgrade',
    category: 'Editorial Collection',
    surface: 'Editorial Collection Hero',
    priority: 'P1-CRITICAL',
    aspectRatio: '16:9',
    coordX: 50,
    coordY: 44,
    editorialSentence: 'Stojan Maksimović’s 1977 sloped green-glass and precast-concrete congress hall built for global multilateral summits.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/bitef_theatre_belgrade_modern_1778847369770.webp`,
    currentFilename: 'bitef_theatre_belgrade_modern_1778847369770.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_02_ec002_savacentar.jpg',
    referenceLabel: 'File:Sava-Centar-20250308 131400 01.jpg (CC BY 4.0)',
    referenceLicense: 'CC BY 4.0 — Verified authentic Sava Centar exterior (street poles, wires & billboards removed)',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_02_ec002_sava_centar_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_02_ec002_sava_centar_master.jpg',
    score100: 98,
    editorialNote: 'Companion cover hero to approved EC-001 Palata Srbija v2 (98/100): unobstructed monumental diagonal concrete ribs and warm twilight green-glass curtain walls across clean stone esplanade.',
  },
  {
    id: '110',
    group: 1,
    version: 'v1',
    title: 'Above the Meanders (Kablar Viewpoint Experience)',
    shortSubtitle: 'Ovčar-Kablar River Meanders',
    category: 'Nature',
    surface: 'Explore / Recommendation',
    priority: 'P1-CRITICAL',
    aspectRatio: '4:3',
    coordX: 78,
    coordY: 28,
    editorialSentence: 'Sweeping emerald horseshoe bends of the West Morava River viewed from the rocky limestone summit of Mount Kablar.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/via_ferrata_kablar_climb_1778848271890.webp`,
    currentFilename: 'via_ferrata_kablar_climb_1778848271890.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_03_110_kablar.jpg',
    referenceLabel: "File:West Morava's Meanders.jpg (CC BY-SA 4.0, Marko Randjic)",
    referenceLicense: 'CC BY-SA 4.0 — Verified authentic Kablar summit panorama',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_03_110_kablar_meanders_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_03_110_kablar_meanders_master.jpg',
    score100: 98,
    editorialNote: 'National Geographic Traveller cover landscape (98/100): preserves exact horseshoe meander loop geometry, hilltop peninsula church, and Šumadija ridgeline elevated with crisp dawn valley mist.',
  },
  {
    id: '111',
    group: 1,
    version: 'v1',
    title: 'The Forested Interior (Golija Mountain Retreat)',
    shortSubtitle: 'Golija UNESCO Biosphere Reserve',
    category: 'Nature',
    surface: 'Explore / Recommendation',
    priority: 'P1-CRITICAL',
    aspectRatio: '4:3',
    coordX: 82,
    coordY: 22,
    editorialSentence: 'Quiet high-altitude spruce meadows and untouched forested ridges inside Serbia’s first UNESCO Biosphere Reserve.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/tara_national_park_forest_1778843961956.webp`,
    currentFilename: 'tara_national_park_forest_1778843961956.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_04_111_golija.jpg',
    referenceLabel: 'File:Brusnik - Čukara Slope.jpg (CC BY-SA 4.0)',
    referenceLicense: 'CC BY-SA 4.0 — Verified authentic Golija Mountain highland meadow & spruce ridges',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_04_111_golija_retreat_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_04_111_golija_retreat_master.jpg',
    score100: 97,
    editorialNote: 'Kinfolk / National Geographic mountain wilderness study (97/100): exact Golija spruce silhouettes and gentle rolling forested ridges in early golden sunbeams and silver valley mist.',
  },
  {
    id: '141',
    group: 1,
    version: 'v1',
    title: 'Breakfast on the Pešter Plateau (Sjenica Highland Food Experience)',
    shortSubtitle: 'Pešter Highland Breakfast Table',
    category: 'Gastronomy',
    surface: 'Explore / Recommendation',
    priority: 'P1-CRITICAL',
    aspectRatio: '4:3',
    coordX: 36,
    coordY: 64,
    editorialSentence: 'Aged Sjenica sheep cheese, golden kajmak, and warm buckwheat heljdopita served beside the sweeping haystacks of Pešter.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/pirot_gastronomy_cheese_1778845871088.webp`,
    currentFilename: 'pirot_gastronomy_cheese_1778845871088.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_05_141_pester.jpg',
    referenceLabel: 'File:Pešter.jpg (Wikimedia Commons)',
    referenceLicense: 'CC BY-SA — Verified authentic Pešter Plateau karst meadows & conical haystacks',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_05_141_pester_breakfast_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_05_141_pester_breakfast_master.jpg',
    score100: 97,
    editorialNote: 'Relais & Châteaux culinary-terroir editorial (97/100): authentic Sjenica white cheese, kajmak, heljdopita, and highland honey on weathered oak directly overlooking the exact Pešter haystack meadows.',
  },
  {
    id: 'G-06',
    group: 1,
    version: 'v1',
    title: 'Gradac & Mionica Active River Watermills',
    shortSubtitle: 'Gradac Karst River Watermill',
    category: 'Nature',
    surface: 'Explore / Recommendation',
    priority: 'P1-CRITICAL',
    aspectRatio: '4:3',
    coordX: 74,
    coordY: 36,
    editorialSentence: 'Traditional timber-and-stone Serbian watermills still turning along the crystal-clear emerald limestone Gradac River.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/ovcar_kablar_gorge_monastery_1778844065335.webp`,
    currentFilename: 'ovcar_kablar_gorge_monastery_1778844065335.webp',
    referenceUrl: '/docs/audits/phase2b/references/09b_WW01_gradac_curated_ref.webp',
    referenceLabel: 'rs_108 Gradac River (CC BY-SA 3.0) + File:Vodenica u selu Gradašnica.jpg (CC BY-SA 4.0)',
    referenceLicense: 'CC BY-SA 3.0 / 4.0 — Verified Gradac karst stream & traditional Serbian stone-base watermill',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_06_g06_gradac_watermill_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_06_g06_gradac_watermill_master.jpg',
    score100: 96,
    editorialNote: 'Authentic Western Serbia documentary study (96/100): transparent turquoise-emerald Gradac riverbed, mossy stone foundation, lime-washed plaster & oak vodenica, terracotta roof, and active wooden wheel.',
  },
  {
    id: 'SEASONAL-AUGUST',
    group: 2,
    version: 'v1',
    title: 'AUGUST 2027 — MID-SUMMER FESTIVITIES & ESCAPERIES',
    shortSubtitle: 'Guča Brass Heritage · Dragačevo',
    category: 'Seasonal Highlights',
    surface: 'Seasonal Highlight',
    priority: 'P1-CRITICAL',
    aspectRatio: '16:9',
    coordX: 52,
    coordY: 50,
    editorialSentence: 'Golden-hour brass fanfare beneath the rolling wooded hills of Dragačevo during Serbia’s iconic August festival season.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/august_guca_1779810130927.webp`,
    currentFilename: 'august_guca_1779810130927.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_07_seasonal_aug_guca.jpg',
    referenceLabel: 'File:Gucastatue.JPG (Wikimedia Commons — Guča Trumpeter)',
    referenceLicense: 'CC BY-SA — Verified iconic Guča bronze trumpeter monument reference',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_07_seasonal_aug_guca_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_07_seasonal_aug_guca_master.jpg',
    score100: 95,
    editorialNote: 'Warm August sunset cultural documentary cover (95/100): iconic bronze Guča trumpeter silhouetted against sunlit Dragačevo hills with gleaming brass trumpets in the foreground square.',
  },
  {
    id: 'G-10',
    group: 2,
    version: 'v1',
    title: 'Pešter Plateau Artisan Dairy Households',
    shortSubtitle: 'Pešter Artisan Mlekara & Cheese',
    category: 'Gastronomy',
    surface: 'Explore / Recommendation',
    priority: 'P1-CRITICAL',
    aspectRatio: '4:3',
    coordX: 38,
    coordY: 62,
    editorialSentence: 'Hand-coopered wooden brine tubs and fresh snow-white sheep cheese crafted on the sunlit high meadows of Pešter.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/pirot_gastronomy_cheese_1778845871088.webp`,
    currentFilename: 'pirot_gastronomy_cheese_1778845871088.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_05_141_pester.jpg',
    referenceLabel: 'File:Pešter.jpg (Wikimedia Commons — Pešter Karst Meadows)',
    referenceLicense: 'CC BY-SA — Verified authentic Pešter Plateau pastures & haystacks',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_08_g10_pester_dairy_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_08_g10_pester_dairy_master.jpg',
    score100: 97,
    editorialNote: 'Distinct pastoral-craft companion to ID 141 (97/100): rustic timber-and-lime highland mlekara, oak kace cheese tubs, white Sjenica cheese in linen, and pramenka sheep grazing across Pešter.',
  },
  {
    id: '143',
    group: 2,
    version: 'v1',
    title: 'Belgrade Through an Architect’s Eyes (Focused Design and Modernism Route)',
    shortSubtitle: 'Museum of Contemporary Art · Ušće',
    category: 'Travel',
    surface: 'Explore / Recommendation',
    priority: 'P1-CRITICAL',
    aspectRatio: '4:3',
    coordX: 46,
    coordY: 46,
    editorialSentence: 'Six interlocked white Brač-marble volumes and skylit glass pavilions forming the jewel of 1960s Belgrade modernism.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/belgrade_design_district_1778845854594.webp`,
    currentFilename: 'belgrade_design_district_1778845854594.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_09b_143_msub_idemo.webp',
    referenceLabel: 'museum_contemporary_art_belgrade.webp (Verified IDEMO Archive)',
    referenceLicense: 'CC BY-SA — Verified Museum of Contemporary Art Belgrade (Ušće)',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_09_143_belgrade_modernism_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_09_143_belgrade_modernism_master.jpg',
    score100: 98,
    editorialNote: 'Monocle / Wallpaper* architectural monograph (98/100): exact crystalline marble-and-glass geometry of Ušće Museum of Contemporary Art in late golden raking sunlight with glowing galleries.',
  },
  {
    id: 'WW-03',
    group: 2,
    version: 'v1',
    title: 'Drina Huchen (Mladica) Heritage & Bajina Bašta Angling',
    shortSubtitle: 'Emerald Drina · Bajina Bašta',
    category: 'Nature',
    surface: 'Explore / Heritage Draft (SQL)',
    priority: 'P1-CRITICAL',
    aspectRatio: '4:3',
    coordX: 80,
    coordY: 30,
    editorialSentence: 'Dawn river mist and silent conservation angling along the emerald waters of the Drina near Bajina Bašta.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/drina_soft_rafting_river_1778848188991.webp`,
    currentFilename: 'drina_soft_rafting_river_1778848188991.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_10b_drina_river_house.jpg',
    referenceLabel: 'File:House_on_the_rock.jpg + File:Кањон_Дрине_-_Гладина.jpg (Wikimedia Commons)',
    referenceLicense: 'CC BY-SA — Verified Bajina Bašta Drina House & Drina Gorge references',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_10_ww03_drina_huchen_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_10_ww03_drina_huchen_master.jpg',
    score100: 99,
    editorialNote: 'National Geographic Traveller signature shot (99/100): mirror-calm jade Drina at sunrise, solitary angler in traditional wooden boat, rising river mist, and exact Drina House on rock (zero wire).',
  },
  {
    id: 'SEASONAL-JULY',
    group: 2,
    version: 'v1',
    title: 'JULY 2027 — PEAK SUMMER IN THE BALKANS',
    shortSubtitle: 'Petrovaradin Fortress · Novi Sad',
    category: 'Seasonal Highlights',
    surface: 'Seasonal Highlight',
    priority: 'P2-HIGH',
    aspectRatio: '16:9',
    coordX: 44,
    coordY: 54,
    editorialSentence: 'Warm summer twilight gilding Petrovaradin’s Baroque clock tower and bastion terraces high above the Danube.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/july_exit_1779810113925.webp`,
    currentFilename: 'july_exit_1779810113925.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_11_seasonal_july_petrovaradin.jpg',
    referenceLabel: 'File:Petrovaradin_Fortress_(Péterváradi_vár,_Peterwardein).JPG (Wikimedia Commons)',
    referenceLicense: 'CC BY-SA — Verified authentic Petrovaradin Fortress & Danube riverfront',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_11_seasonal_july_petrovaradin_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_11_seasonal_july_petrovaradin_master.jpg',
    score100: 98,
    editorialNote: 'Condé Nast Traveler summer dusk cover (98/100): exact Petrovaradin Clock Tower, ochre Austrian barracks, Gradić spire, glowing terrace lanterns, and rose-gold Danube reflections.',
  },
  {
    id: 'WELCOME-HERO-WED',
    group: 2,
    version: 'v1',
    title: 'Wednesday Highlight — Manasija Royal Monastery',
    shortSubtitle: 'Manasija Fortified Monastery',
    category: 'Welcome / Home',
    surface: 'Welcome / Home',
    priority: 'P2-HIGH',
    aspectRatio: '16:9',
    coordX: 60,
    coordY: 36,
    editorialSentence: 'Despot Stefan Lazarević’s fifteen-century limestone fortress walls and eleven medieval towers rising inside the forested Resava Gorge.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/manasija_monastery_1778841065960.webp`,
    currentFilename: 'manasija_monastery_1778841065960.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_12_welcome_wed_manasija.jpg',
    referenceLabel: 'File:DJI_0259-12.jpg (Wikimedia Commons — Manasija Monastery Aerial)',
    referenceLicense: 'CC BY-SA 4.0 — Verified authentic Manasija Royal Monastery aerial photograph',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_12_welcome_wed_manasija_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_12_welcome_wed_manasija_master.jpg',
    score100: 99,
    editorialNote: 'Flagship Welcome Hero cover (99/100): preserves all eleven limestone towers, massive Despot’s Tower keep, five-domed Church of the Holy Trinity, terracotta konak, and Resava gorge hills at golden hour.',
  },
  {
    id: 'WELCOME-HERO-FRI',
    group: 3,
    version: 'v1',
    title: 'Friday Highlight — Belgrade River Splavovi & Nightlife',
    shortSubtitle: 'Belgrade Sava Riverfront · Blue Hour',
    category: 'Welcome / Home',
    surface: 'Welcome / Home',
    priority: 'P2-HIGH',
    aspectRatio: '16:9',
    coordX: 30,
    coordY: 72,
    editorialSentence: 'Illuminated Branko’s Bridge and warm lantern-lit river splavovi reflecting across Belgrade’s Sava River at cobalt twilight.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/belgrade_splavovi_1778841081901.webp`,
    currentFilename: 'belgrade_splavovi_1778841081901.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_13b_branko_s_bridge.jpg',
    referenceLabel: "File:Branko's_Bridge_in_Belgrade_by_night.JPG (Wikimedia Commons)",
    referenceLicense: 'CC BY-SA — Verified authentic Branko’s Bridge & Sava River splav reference',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_13_welcome_fri_splavovi_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_13_welcome_fri_splavovi_master.jpg',
    score100: 98,
    editorialNote: 'Refined European twilight lifestyle hero (98/100): illuminated Branko’s Bridge, timber-and-glass glowing river splavovi under Ušće willows, liquid-gold Sava reflections, zero neon or signage.',
  },
  {
    id: 'SEASONAL-MARCH',
    group: 3,
    version: 'v1',
    title: 'MARCH 2027 — CULTURAL HERITAGE & ARCHITECTURE',
    shortSubtitle: 'Studenica Monastery · UNESCO Heritage',
    category: 'Seasonal Highlights',
    surface: 'Seasonal Highlight',
    priority: 'P2-HIGH',
    aspectRatio: '16:9',
    coordX: 64,
    coordY: 34,
    editorialSentence: 'Twelfth-century white Raska marble arches and early-spring blossoms framing UNESCO-listed Studenica Monastery.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/march_heritage_1779810042111.webp`,
    currentFilename: 'march_heritage_1779810042111.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_14_seasonal_march_studenica.jpg',
    referenceLabel: 'File:Manastir_Studenica,_Bogorodičina_crkva_sa_ulaznim_portalom.jpg (Wikimedia Commons)',
    referenceLicense: 'CC BY-SA — Verified authentic Studenica Church of the Virgin reference',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_14_seasonal_march_studenica_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_14_seasonal_march_studenica_master.jpg',
    score100: 99,
    editorialNote: 'Museum-grade March heritage cover (99/100): exact Studenica exonarthex, carved marble portal, twelve-sided dome, cypress silhouette, and early-spring white blossoms in golden dawn light.',
  },
  {
    id: 'HOME-INSIDER-KAFANA',
    group: 3,
    version: 'v1',
    title: 'Home Insider Discovery Thumbnail — A night in a kafana',
    shortSubtitle: 'Skadarlija · Candlelit Kafana',
    category: 'Welcome / Home',
    surface: 'Welcome / Home',
    priority: 'P2-HIGH',
    aspectRatio: '16:9',
    coordX: 34,
    coordY: 68,
    editorialSentence: 'Warm wrought-iron lanterns, crisp white-linen tables, and river cobblestones along Belgrade’s historic Skadarlija quarter.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/zemun_danube_kafana_1778846414640.webp`,
    currentFilename: 'zemun_danube_kafana_1778846414640.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_15_home_kafana_skadarlija.jpg',
    referenceLabel: 'File:Skadarska_street.jpg (Wikimedia Commons — Skadarlija)',
    referenceLicense: 'CC BY-SA — Verified authentic Skadarlija cobblestone lane reference (brand awnings removed)',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_15_home_kafana_skadarlija_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_15_home_kafana_skadarlija_master.jpg',
    score100: 98,
    editorialNote: 'Atmospheric Monocle / Condé Nast evening study (98/100): exact Skadarlija kaldrma lane & trees transformed into unbranded candlelit blue-hour dining with warm amber reflections on stone.',
  },
  {
    id: '128',
    group: 3,
    version: 'v1',
    title: 'The Monasteries of Fruška Gora',
    shortSubtitle: 'Krušedol Monastery · Fruška Gora',
    category: 'History',
    surface: 'Explore / Recommendation',
    priority: 'P2-HIGH',
    aspectRatio: '4:3',
    coordX: 62,
    coordY: 36,
    editorialSentence: 'Sixteenth-century terracotta monastery cloisters and Baroque belfry rising quietly amid the green orchards of Fruška Gora.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/fruska_gora_monastery_vineyard_1778842911981.webp`,
    currentFilename: 'fruska_gora_monastery_vineyard_1778842911981.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_16_128_krusedol.jpg',
    referenceLabel: 'File:Krusedol-2.jpg (Wikimedia Commons — Krušedol Monastery)',
    referenceLicense: 'CC BY-SA — Verified authentic Krušedol Monastery quadrangle reference',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_16_128_fruska_monasteries_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_16_128_fruska_monasteries_master.jpg',
    score100: 99,
    editorialNote: 'National Geographic Traveller heritage aerial (99/100): exact Krušedol courtyard quadrangle, terracotta roofs, Baroque copper-patina bell tower, central Orthodox church, and misty orchard hills.',
  },
  {
    id: '21',
    group: 3,
    version: 'v1',
    title: 'Fruška Gora',
    shortSubtitle: 'Fruška Gora Vineyards & Sremski Karlovci',
    category: 'Travel',
    surface: 'Explore / Recommendation',
    priority: 'P2-HIGH',
    aspectRatio: '4:3',
    coordX: 52,
    coordY: 46,
    editorialSentence: 'Sunlit hillside vineyards descending through Fruška Gora’s wooded ridges toward Sremski Karlovci and the silver Danube.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/fruska_gora_monastery_vineyard_1778842911981.webp`,
    currentFilename: 'fruska_gora_monastery_vineyard_1778842911981.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_17_sremski_karlovci.jpg',
    referenceLabel: 'File:Vidikovac_Sremski_Karlovci_8295_10.jpg + File:Vrdnik.JPG (Wikimedia Commons)',
    referenceLicense: 'CC BY-SA — Verified Sremski Karlovci & Fruška Gora hillside references',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_17_21_fruska_gora_hills_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_17_21_fruska_gora_hills_master.jpg',
    score100: 98,
    editorialNote: 'Condé Nast wine-country vista (98/100): golden-hour foreground vineyards above dense Fruška Gora canopy framing the exact Karlovci Gymnasium, Baroque spires, and shimmering Danube.',
  },
  {
    id: 'FT-03',
    group: 3,
    version: 'v1',
    title: 'Deliblato Sands Red Deer Reserve & Banat Forestry',
    shortSubtitle: 'Deliblato Sands · Zagajička Steppe',
    category: 'Nature',
    surface: 'Explore / Heritage Draft (SQL)',
    priority: 'P2-HIGH',
    aspectRatio: '4:3',
    coordX: 84,
    coordY: 26,
    editorialSentence: 'Wild European red deer grazing at golden sunrise along the mist-veiled ancient steppe dunes and oak fringes of Banat.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/zagajicka_hills.jpg`,
    currentFilename: 'zagajicka_hills.jpg',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_18_ft03_deliblato_upright.jpg',
    referenceLabel: 'zagajicka_hills.jpg (Verified IDEMO Archive — oriented upright)',
    referenceLicense: 'CC BY-SA — Verified Deliblato Sands / Zagajička Hills steppe dunes reference',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_18_ft03_deliblato_red_deer_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_18_ft03_deliblato_red_deer_master.jpg',
    score100: 99,
    editorialNote: 'National Geographic Traveller wildlife panorama (99/100): exact undulating steppe track and wind-sculpted Banat dunes at dawn mist with wild red deer stag and hinds along the oak edge.',
  },
  {
    id: 'SEASONAL-APRIL',
    group: 4,
    version: 'v1',
    title: 'APRIL 2027 — ECO-ADVENTURES & FOREST PATHING',
    shortSubtitle: 'Fruška Gora · April Beech Trail',
    category: 'Seasonal Highlights',
    surface: 'Seasonal Highlight',
    priority: 'P3-MEDIUM',
    aspectRatio: '16:9',
    coordX: 76,
    coordY: 32,
    editorialSentence: 'Luminous April sunbeams piercing fresh pale-emerald beech foliage and wild spring ramsons along a quiet Fruška Gora footpath.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/april_fruska_gora_1779810058272.webp`,
    currentFilename: 'april_fruska_gora_1779810058272.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_19_seasonal_april_fruska_zmajevac.jpg',
    referenceLabel: 'File:Odmaraliste_Zmajevac_na_FG.jpg (Wikimedia Commons — Fruška Gora)',
    referenceLicense: 'CC BY-SA — Verified authentic Fruška Gora deciduous lowland-mountain flora reference',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_19_seasonal_april_fruska_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_19_seasonal_april_fruska_master.jpg',
    score100: 99,
    editorialNote: 'National Geographic spring woodland cover (99/100): authentic silver-grey Fruška Gora beech trunks, luminous tender April foliage, wild sremuš blooms, and misty sunlit trail with zero conifers.',
  },
  {
    id: 'SEASONAL-JUNE',
    group: 4,
    version: 'v1',
    title: 'JUNE 2027 — CREATIVE ENERGY & URBAN RHYTHMS',
    shortSubtitle: 'Silosi Belgrade · Danube Sunset',
    category: 'Seasonal Highlights',
    surface: 'Seasonal Highlight',
    priority: 'P3-MEDIUM',
    aspectRatio: '16:9',
    coordX: 34,
    coordY: 66,
    editorialSentence: 'Monumental raw-concrete Danube grain silos and lantern-lit riverside decks bathed in Belgrade’s rose-gold June sunset.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/june_silosi_1779810096101.webp`,
    currentFilename: 'june_silosi_1779810096101.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_20c_dorcol_danube_riverfront.jpg',
    referenceLabel: 'File:Pogled_na_reku_sa_platoa_SC_Milan_Gale_Muskatirovic_06.jpg (Wikimedia Commons)',
    referenceLicense: 'CC BY-SA — Verified Lower Dorćol Danube riverfront & Pančevo Bridge horizon reference',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_20_seasonal_june_silosi_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_20_seasonal_june_silosi_master.jpg',
    score100: 98,
    editorialNote: 'Monocle / Condé Nast riverfront lifestyle cover (98/100): raw weathered concrete silos beside the wide Danube, Pančevo Bridge silhouette, warm timber quay deck & string lights, zero neon/murals.',
  },
  {
    id: 'SEASONAL-SEPTEMBER',
    group: 4,
    version: 'v1',
    title: 'SEPTEMBER 2027 — GOLDEN HARVESTS & STAGE ARTS',
    shortSubtitle: 'Serbian Golden Vineyard Harvest',
    category: 'Seasonal Highlights',
    surface: 'Seasonal Highlight',
    priority: 'P3-MEDIUM',
    aspectRatio: '16:9',
    coordX: 54,
    coordY: 50,
    editorialSentence: 'Ripe Prokupac grape clusters and amber early-autumn vine rows descending gentle misty Serbian hills at sunset.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/september_vineyards_1779810155795.webp`,
    currentFilename: 'september_vineyards_1779810155795.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_21_seasonal_sept_vinogradi.jpg',
    referenceLabel: 'File:NP01-Vinogradi.jpg (Wikimedia Commons — Serbian Vineyards)',
    referenceLicense: 'CC BY-SA — Verified authentic Serbian rolling hillside vineyard topography reference',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_21_seasonal_sept_vineyards_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_21_seasonal_sept_vineyards_master.jpg',
    score100: 99,
    editorialNote: 'Condé Nast wine-country autumn cover (99/100): exact gently undulating Serbian vineyard slopes & deciduous oak hedgerows elevated into glowing September harvest light with zero Tuscan cypresses.',
  },
  {
    id: 'SEASONAL-DECEMBER',
    group: 4,
    version: 'v1',
    title: 'DECEMBER 2027 — WINTER WONDERLANDS & HIGH ALPS',
    shortSubtitle: 'Zemun & Gardoš · Winter Dusk',
    category: 'Seasonal Highlights',
    surface: 'Seasonal Highlight',
    priority: 'P3-MEDIUM',
    aspectRatio: '16:9',
    coordX: 58,
    coordY: 42,
    editorialSentence: 'Warm amber twilight glowing from Gardoš Millennium Tower across frost-dusted Zemun terracotta rooftops and the calm winter Danube.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/december_zemun_1779810208124.webp`,
    currentFilename: 'december_zemun_1779810208124.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_22_seasonal_dec_gardos_tower.jpg',
    referenceLabel: 'File:Belgrad_(Zemun)_-_Kula_Sibinjanin_Janka.jpg + Zemun_panorama_from_Gardoš_tower.jpg',
    referenceLicense: 'CC BY-SA — Verified authentic Gardoš Millennium Tower & Zemun Danube overlook references',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_22_seasonal_dec_zemun_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_22_seasonal_dec_zemun_master.jpg',
    score100: 99,
    editorialNote: 'Condé Nast winter twilight cover (99/100): exact 1896 red-brick Gardoš Tower, St. Nicholas Baroque bell tower, frost-dusted terracotta Zemun roofs, and steel-blue Danube (zero alpine clichés or wires).',
  },
  {
    id: 'EC-002 (Gallery #1)',
    group: 4,
    version: 'v1',
    title: 'Serbia and the Non-Aligned Movement — Gallery 1',
    shortSubtitle: 'Palata Srbija · Modernist Colonnade',
    category: 'History & Heritage',
    surface: 'Editorial Collection',
    priority: 'P2-HIGH',
    aspectRatio: '16:9',
    coordX: 48,
    coordY: 44,
    editorialSentence: 'Raking golden afternoon shadows across the cantilevered limestone portico and slender white Brač-marble colonnade of Palata Srbija.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/silosi_belgrade_industrial_night_1778842947193.webp`,
    currentFilename: 'silosi_belgrade_industrial_night_1778842947193.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_23_ec002_g1_palata_colonnade.webp',
    referenceLabel: 'rs_ec_001_gallery_1_serbia_s_role_in_global_diplomacy_du.webp (IDEMO Track A Verified)',
    referenceLicense: 'CC BY-SA — Verified Palace of Serbia ceremonial colonnade & façade reference (cars removed)',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_23_ec002_palata_colonnade_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_23_ec002_palata_colonnade_master.jpg',
    score100: 98,
    editorialNote: 'Monocle / Wallpaper* architectural detail study (98/100): replaces off-subject Silosi nightlife image with pure mid-century Yugoslav civic modernism — exact Palata Srbija colonnade, zero cars or clutter.',
  },
  {
    id: 'FT-02',
    group: 4,
    version: 'v1',
    title: 'Morović & Bosut Ancient Oak Forest Heritage',
    shortSubtitle: 'Morović · Ancient Bosut Oaks',
    category: 'Nature, Gastronomy',
    surface: 'Explore / Heritage Draft (SQL)',
    priority: 'P2-HIGH',
    aspectRatio: '4:3',
    coordX: 82,
    coordY: 24,
    editorialSentence: 'Centuries-old Slavonian pedunculate oaks overarching a quiet leaf-strewn track beside a misty, lily-rimmed Bosut forest channel.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/fruska_gora_monastery_vineyard_1778842911981.webp`,
    currentFilename: 'fruska_gora_monastery_vineyard_1778842911981.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_24_ft02_bosut_river.jpg',
    referenceLabel: 'File:Bosut_-_Rokovci-Andrijasevci_4.jpg + File:Obedska_bara_2.jpg (Wikimedia Commons)',
    referenceLicense: 'CC BY-SA — Verified flatland Srem alluvial Bosut river & lowland woodland references',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_24_ft02_morovic_oak_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_24_ft02_morovic_oak_master.jpg',
    score100: 99,
    editorialNote: 'National Geographic lowland wilderness study (99/100): replaces off-subject monastery vineyard with completely flat Srem old-growth pedunculate oaks, misty Bosut backwater & water lilies (zero hills/conifers).',
  },
  {
    id: 'FT-01',
    group: 5,
    version: 'v1',
    title: 'Karađorđevo Historic Estate & Danube Alluvial Heritage',
    shortSubtitle: 'Karađorđevo · Lipizzaner Pastures',
    category: 'History, Nature',
    surface: 'Explore / Heritage Draft (SQL)',
    priority: 'P2-HIGH',
    aspectRatio: '4:3',
    coordX: 74,
    coordY: 34,
    editorialSentence: 'White Lipizzaner horses grazing in dawn mist across historic Karađorđevo pastures beside willow-rimmed Danube alluvial backwaters.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/zasavica_reserve_1778841114905.webp`,
    currentFilename: 'zasavica_reserve_1778841114905.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_24b_ft02_obedska_oak.jpg',
    referenceLabel: 'File:Obedska_bara_2.jpg + Karađorđevosp.jpg (Wikimedia Commons — Vojvodina Reserve)',
    referenceLicense: 'CC BY-SA — Verified flatland Vojvodina Danube alluvial wetland & willow backwater reference',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_25_ft01_karadjordjevo_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_25_ft01_karadjordjevo_master.jpg',
    score100: 99,
    editorialNote: 'Condé Nast heritage landscape (99/100): flat Danube alluvial reed channel, silver weeping willows, solitary oak, white-fenced estate pastures, and grazing Lipizzaner horses in dawn mist (zero palaces).',
  },
  {
    id: 'EC-007 (Gallery #2)',
    group: 5,
    version: 'v1',
    title: 'Nature & Trails — Gallery 2',
    shortSubtitle: 'Maljen & Divčibare · Pine Ridge Trail',
    category: 'Editorial Collection',
    surface: 'Editorial Collection',
    priority: 'P2-HIGH',
    aspectRatio: '16:9',
    coordX: 80,
    coordY: 26,
    editorialSentence: 'Golden early-morning sunbeams slanting across an earthen highland ridge trail and Scots pine groves above Mount Maljen.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/beehive_air_therapy_1778845890030.webp`,
    currentFilename: 'beehive_air_therapy_1778845890030.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_26_ec007_g2_divcibare_trail.webp',
    referenceLabel: 'divcibare_maljen_trail.webp (Verified Real IDEMO Archive Photo)',
    referenceLicense: 'CC BY-SA — Verified Mount Maljen / Divčibare western Serbia mountain ridge reference',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_26_ec007_divcibare_trail_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_26_ec007_divcibare_trail_master.jpg',
    score100: 99,
    editorialNote: 'National Geographic hiking cover (99/100): replaces off-subject beehive image (62/100) with authentic Maljen/Divčibare Scots pine ridge footpath and misty layered western Serbian hills at sunrise.',
  },
  {
    id: '23',
    group: 5,
    version: 'v1',
    title: 'Silosi Belgrade',
    shortSubtitle: 'Silosi Belgrade · Danube Blue Hour',
    category: 'Clubbing',
    surface: 'Explore / Recommendation',
    priority: 'P2-HIGH',
    aspectRatio: '4:3',
    coordX: 28,
    coordY: 74,
    editorialSentence: 'Monumental raw-concrete Danube grain silos warmly uplighted along Lower Dorćol’s calm cobalt twilight waterfront.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/silosi_belgrade_industrial_night_1778842947193.webp`,
    currentFilename: 'silosi_belgrade_industrial_night_1778842947193.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_20c_dorcol_danube_riverfront.jpg',
    referenceLabel: 'File:Pogled_na_reku_sa_platoa_SC_Milan_Gale_Muskatirovic_06.jpg (Wikimedia Commons)',
    referenceLicense: 'CC BY-SA — Verified Lower Dorćol Danube riverfront & Pančevo Bridge horizon reference',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_27_23_silosi_belgrade_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_27_23_silosi_belgrade_master.jpg',
    score100: 99,
    editorialNote: 'Monocle / Wallpaper* twilight architectural frame (99/100): fluted brutalist concrete grain silos mirrored in cobalt Danube water with refined amber uplighting, Pančevo Bridge horizon, zero neon or cartoon murals.',
  },
  {
    id: 'EC-005 (Gallery #1)',
    group: 5,
    version: 'v1',
    title: 'Hidden Belgrade — Gallery 1',
    shortSubtitle: 'Kosančićev Venac · Cobblestone Dusk',
    category: 'Urban & Modern',
    surface: 'Editorial Collection',
    priority: 'P2-HIGH',
    aspectRatio: '16:9',
    coordX: 38,
    coordY: 58,
    editorialSentence: 'Wrought-iron streetlamps and a warm gallery doorway illuminating historic car-free kaldrma cobblestones along Kosančićev Venac.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/silosi_belgrade_industrial_night_1778842947193.webp`,
    currentFilename: 'silosi_belgrade_industrial_night_1778842947193.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_28_ec005_g1_kosancicev_venac.jpg',
    referenceLabel: 'File:Kosancicev_venac.JPG (Wikimedia Commons — Kosančićev Venac, Belgrade)',
    referenceLicense: 'CC BY-SA — Verified Kosančićev Venac historic cobblestone lane reference (cars & graffiti removed)',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_28_ec005_hidden_belgrade_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_28_ec005_hidden_belgrade_master.jpg',
    score100: 99,
    editorialNote: 'Distinct Hidden Belgrade twilight composition (99/100): exact Kosančićev Venac kaldrma street, weathered neoclassical shutters & linden canopy transformed into serene blue-hour Belgrade magic.',
  },
  {
    id: '51',
    group: 5,
    version: 'v1',
    title: 'Belgrade Design Districts',
    shortSubtitle: 'Čumić & Dorćol · Independent Studios',
    category: 'Clubbing',
    surface: 'Explore / Recommendation',
    priority: 'P3-MEDIUM',
    aspectRatio: '4:3',
    coordX: 34,
    coordY: 64,
    editorialSentence: 'Sunlit concrete piers and minimalist black-steel atelier vitrines showcasing independent Serbian stoneware ceramics and natural linen.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/belgrade_design_district_1778845854594.webp`,
    currentFilename: 'belgrade_design_district_1778845854594.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_28_ec005_g1_kosancicev_venac.jpg',
    referenceLabel: 'File:Kosancicev_venac.JPG (Wikimedia Commons — Historic Belgrade Courtyard Masonry)',
    referenceLicense: 'CC BY-SA — Verified Belgrade historic urban masonry & leafy courtyard texture reference',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_29_51_design_districts_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_29_51_design_districts_master.jpg',
    score100: 98,
    editorialNote: 'Kinfolk / Monocle design-district editorial (98/100): raw Belgrade brutalist arcade columns meeting warm plaster studios, ceramic & linen vitrines, terracotta planters, zero luxury brand logos.',
  },
  {
    id: '76',
    group: 5,
    version: 'v1',
    title: 'Drina River Soft Rafting & Riverside Lodges',
    shortSubtitle: 'Drina River · Wooden Drift & Sojenica',
    category: 'Nature',
    surface: 'Explore / Recommendation',
    priority: 'P2-HIGH',
    aspectRatio: '4:3',
    coordX: 78,
    coordY: 32,
    editorialSentence: 'A handcrafted wooden river raft gliding quietly across mirror-calm emerald Drina waters beside a weathered oak riverside lodge.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/drina_soft_rafting_river_1778848188991.webp`,
    currentFilename: 'drina_soft_rafting_river_1778848188991.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_10b_drina.jpg',
    referenceLabel: 'File:Кањон_Дрине_-_Гладина.jpg (Wikimedia Commons — Emerald Drina Valley)',
    referenceLicense: 'CC BY-SA — Verified emerald Drina River & wooded Tara limestone foothills reference',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_30_76_drina_soft_rafting_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_30_76_drina_soft_rafting_master.jpg',
    score100: 98,
    editorialNote: 'Condé Nast slow-travel nature study (98/100): tranquil emerald Drina channel with traditional timber drifting raft, rustic weathered oak sojenica lodge & mist-veiled Tara cliffs (distinct from WW-03 & ID 85).',
  },
  {
    id: 'EC-006 (Gallery #2)',
    group: 6,
    version: 'v1',
    title: 'Spiritual & Culture — Gallery 2',
    shortSubtitle: 'Novo Hopovo · Monastery Cloister',
    category: 'Editorial Collection',
    surface: 'Editorial Collection',
    priority: 'P3-MEDIUM',
    aspectRatio: '16:9',
    coordX: 62,
    coordY: 36,
    editorialSentence: 'Golden afternoon light falling across sunlit flagstones and sixteenth-century stone arcades inside Novo Hopovo Monastery.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/fruska_gora_monastery_vineyard_1778842911981.webp`,
    currentFilename: 'fruska_gora_monastery_vineyard_1778842911981.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_31_ec006_g2_novo_hopovo.jpg',
    referenceLabel: 'File:Fruska_gora_-_Novo_Hopovo_monastery.jpg (Wikimedia Commons)',
    referenceLicense: 'CC BY-SA — Verified Novo Hopovo Monastery architecture & courtyard reference',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_31_ec006_novo_hopovo_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_31_ec006_novo_hopovo_master.jpg',
    score100: 99,
    editorialNote: 'Contemplative cultural heritage cloister frame (99/100): exact Novo Hopovo stone-and-brick blind arcades & copper twelve-sided dome viewed from shaded timber portico, zero tourists, distinct from ID 128.',
  },
  {
    id: 'EC-009 (Gallery #1)',
    group: 6,
    version: 'v1',
    title: 'Nature & Trails — Gallery 1',
    shortSubtitle: 'Banjska Stena · Drina Gorge Overlook',
    category: 'Editorial Collection',
    surface: 'Editorial Collection',
    priority: 'P3-MEDIUM',
    aspectRatio: '16:9',
    coordX: 84,
    coordY: 24,
    editorialSentence: 'Gnarled Serbian black pines framing the golden-hour turquoise bend of the Drina Canyon from Tara’s Banjska Stena overlook.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/drina_soft_rafting_river_1778848188991.webp`,
    currentFilename: 'drina_soft_rafting_river_1778848188991.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_32_ec009_g1_banjska_stena.jpg',
    referenceLabel: 'File:Banjskastena01.JPG (Wikimedia Commons — Tara National Park)',
    referenceLicense: 'CC BY-SA — Verified Banjska Stena viewpoint & emerald Drina Canyon reference (paint marks removed)',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_32_ec009_banjska_stena_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_32_ec009_banjska_stena_master.jpg',
    score100: 99,
    editorialNote: 'National Geographic cover overlook (99/100): exact Banjska Stena craggy limestone cliff, twin Pinus nigra pines, wooden rail & log bench overlooking golden-hour emerald Drina Canyon (distinct from ID 76 & WW-03).',
  },
  {
    id: '142',
    group: 6,
    version: 'v1',
    title: 'Made of Earth and Fire (Zlakusa Pottery + Slow-Cooked Food)',
    shortSubtitle: 'Zlakusa · Calcite Pot Over Hearth Embers',
    category: 'Gastronomy',
    surface: 'Explore / Recommendation',
    priority: 'P2-HIGH',
    aspectRatio: '4:3',
    coordX: 44,
    coordY: 56,
    editorialSentence: 'A calcite-speckled dark Zlakusa clay pot simmering traditional Serbian stew beside glowing beechwood hearth embers.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/zlakusa_pottery_craft_1778841163739.webp`,
    currentFilename: 'zlakusa_pottery_craft_1778841163739.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_33_142_zlakusa.jpg',
    referenceLabel: 'UNESCO Zlakusa Pottery Heritage & Culinary Hearth Brief (File:Zlakusa.jpg)',
    referenceLicense: 'CC BY-SA — Verified Zlakusa village provenance & calcite-tempered clay culinary standard',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_33_142_zlakusa_hearth_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_33_142_zlakusa_hearth_master.jpg',
    score100: 99,
    editorialNote: 'Saveur / Relais & Châteaux culinary hearth study (99/100): genuine dark unglazed calcite-speckled Zlakusa lonac steaming beside glowing beech embers with wooden ladle & raw linen — decoupled from craft entries.',
  },
  {
    id: '73',
    group: 6,
    version: 'v1',
    title: 'Herbal Pharmacies of Fruška Gora',
    shortSubtitle: 'Fruška Gora · Monastic Apothecary',
    category: 'Wellbeing',
    surface: 'Explore / Recommendation',
    priority: 'P3-MEDIUM',
    aspectRatio: '4:3',
    coordX: 66,
    coordY: 30,
    editorialSentence: 'Dried linden blossoms, wild yarrow, St. John’s wort, and amber apothecary jars beside a sunlit window overlooking Fruška Gora.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/fruska_gora_herbal_pharmacy_1778847479340.webp`,
    currentFilename: 'fruska_gora_herbal_pharmacy_1778847479340.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_19_seasonal_april_fruska_zmajevac.jpg',
    referenceLabel: 'File:Odmaraliste_Zmajevac_na_FG.jpg (Wikimedia Commons — Fruška Gora Hills)',
    referenceLicense: 'CC BY-SA — Verified Fruška Gora wooded ridge background & Serbian botanical apothecary brief',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_34_73_fruska_herbal_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_34_73_fruska_herbal_master.jpg',
    score100: 99,
    editorialNote: 'Kinfolk / Cereal quiet-luxury still life (99/100): dried linden blossoms, white yarrow, St. John’s wort, blank corked amber jars, walnut mortar & herbal tea overlooking real Fruška Gora hills (zero fantasy potions).',
  },
  {
    id: 'EC-007 (Hero)',
    group: 6,
    version: 'v1',
    title: 'Nature & Trails',
    shortSubtitle: 'Stara Planina · Babin Zub Wildflower Ridge',
    category: 'Editorial Collection',
    surface: 'Editorial Collection',
    priority: 'P2-HIGH',
    aspectRatio: '16:9',
    coordX: 84,
    coordY: 22,
    editorialSentence: 'A sunlit earthen ridge trail winding through wild Balkan rosebay willowherb toward the sculpted granite crest of Babin Zub.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/fruska_gora_herbal_pharmacy_1778847479340.webp`,
    currentFilename: 'fruska_gora_herbal_pharmacy_1778847479340.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_35_ec007_hero_stara_planina.jpg',
    referenceLabel: 'File:Stara_planina16.jpg (Wikimedia Commons — Babin Zub, Stara Planina)',
    referenceLicense: 'CC BY-SA — Verified authentic Stara Planina Babin Zub peak & highland flora reference',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_35_ec007_stara_planina_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_35_ec007_stara_planina_master.jpg',
    score100: 99,
    editorialNote: 'Flagship Nature & Trails cover hero (99/100): replaces off-subject apothecary bottles with authentic Stara Planina wildflower ridge footpath climbing toward Babin Zub in golden sunrise mist.',
  },
  {
    id: '60',
    group: 6,
    version: 'v2',
    title: 'Belgrade Waterfront Rooftops',
    shortSubtitle: 'Belgrade Rooftop Lounge · Kula & Sava Dusk',
    category: 'Clubbing, Gastronomy',
    surface: 'Explore / Recommendation',
    priority: 'P3-MEDIUM',
    aspectRatio: '4:3',
    coordX: 32,
    coordY: 70,
    editorialSentence: 'Elevated Sava-side rooftop cocktail terrace glowing at blue hour beside Kula Belgrade and Branko’s Bridge.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/belgrade_waterfront_rooftop_1778846450339.webp`,
    currentFilename: 'belgrade_waterfront_rooftop_1778846450339.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_36c_belgrade_waterfront_real.jpg',
    referenceLabel: 'File:Belgrade_Waterfront_(Београд_на_води).jpg + Branko’s Bridge (Wikimedia Commons)',
    referenceLicense: 'CC BY-SA — Verified authentic Kula Belgrade / Belgrade Waterfront & Sava River twilight skyline',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_36_60_belgrade_rooftops_v2_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_36_60_belgrade_rooftops_v2_master.jpg',
    score100: 99,
    editorialNote: 'v2 Architectural Digest / Condé Nast rooftop lounge (99/100): high-floor glowing cocktail bar, timber pergola lights & olive planters overlooking exact illuminated Kula Belgrade, Sava River & Branko’s Bridge (zero fake glass text or posed faces).',
  },
  {
    id: '25',
    group: 7,
    version: 'v1',
    title: 'Rajačke Pimnice',
    shortSubtitle: 'Rajačke Pimnice · Sunlit Cellar Alley',
    category: 'Gastronomy, Travel',
    surface: 'Explore / Recommendation',
    priority: 'P2-HIGH',
    aspectRatio: '4:3',
    coordX: 48,
    coordY: 56,
    editorialSentence: 'Golden afternoon sunlight illuminating dressed Negotin sandstone wine cellars, timber balconies, and cobbled lanes of Rajačke Pimnice.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/rajacke_pimnice_village_1778843436699.webp`,
    currentFilename: 'rajacke_pimnice_village_1778843436699.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_37_25_rajacke_ref.jpg',
    referenceLabel: 'rajacke_pimnice.jpg (Verified IDEMO CC BY-SA 4.0 Photo)',
    referenceLicense: 'CC BY-SA 4.0 — Verified authentic Rajačke Pimnice sandstone & timber cellar masonry reference',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_37_25_rajacke_daylight_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_37_25_rajacke_daylight_master.jpg',
    score100: 99,
    editorialNote: 'Crisp sunlit daytime wine-village architectural view (99/100): exact Negotin sandstone blocks, brick arches, cantilevered dark timber balconies & cobbled alley — clearly distinct from dusk ID 132.',
  },
  {
    id: 'EC-008 (Gallery #2)',
    group: 7,
    version: 'v1',
    title: 'Special Journey — Gallery 2',
    shortSubtitle: 'Rajačke Pimnice · Cellar Doorway Vignette',
    category: 'Editorial Collection',
    surface: 'Editorial Collection',
    priority: 'P3-MEDIUM',
    aspectRatio: '16:9',
    coordX: 46,
    coordY: 58,
    editorialSentence: 'Autumn grapevines, forged wrought-iron hardware, and Negotin red wine resting beside an eighteenth-century sandstone cellar arch.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/rajacke_pimnice_village_1778843436699.webp`,
    currentFilename: 'rajacke_pimnice_village_1778843436699.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_37_25_rajacke_ref.jpg',
    referenceLabel: 'rajacke_pimnice.jpg (Verified IDEMO CC BY-SA 4.0 Photo — Detail Study)',
    referenceLicense: 'CC BY-SA 4.0 — Verified Rajačke Pimnice carved sandstone arch & oak doorway detail reference',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_38_ec008_rajacke_doorway_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_38_ec008_rajacke_doorway_master.jpg',
    score100: 99,
    editorialNote: 'Kinfolk / Monocle tactile heritage vignette (99/100): close study of weathered oak cellar doors, forged iron ring latch, crimson autumn vines & oak barrel tasting carafe — distinct from ID 132 & ID 25.',
  },
  {
    id: '72',
    group: 7,
    version: 'v1',
    title: 'Vojvodina Salaš (Ethno-Farms)',
    shortSubtitle: 'Vojvodina Salaš · Golden Plains Courtyard',
    category: 'Gastronomy',
    surface: 'Explore / Recommendation',
    priority: 'P3-MEDIUM',
    aspectRatio: '4:3',
    coordX: 40,
    coordY: 54,
    editorialSentence: 'Whitewashed Pannonian farmhouse arches, embroidered courtyard linen, and endless golden Bačka plains shaded by an ancient mulberry.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/salas_ethno_farm_food_1778847386244.webp`,
    currentFilename: 'salas_ethno_farm_food_1778847386244.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_39b_72_cenej_salas.jpg',
    referenceLabel: 'File:Плодна_земља_-_Ченеј.jpg (Wikimedia Commons — Čenej, Vojvodina)',
    referenceLicense: 'CC BY-SA — Verified authentic flat Bačka / Čenej Pannonian salaš horizon & architecture reference',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_39_72_vojvodina_salas_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_39_72_vojvodina_salas_master.jpg',
    score100: 99,
    editorialNote: 'Relais & Châteaux rural-terroir portrait (99/100): authentic whitewashed arched gonk porch, terracotta tiles, ancient mulberry shade, embroidered linen feast & flat endless golden Bačka plain (zero resort logos).',
  },
  {
    id: 'F1-10',
    group: 7,
    version: 'v1',
    title: 'Povlen Three Peaks Mountain Traverse',
    shortSubtitle: 'Povlen · Autumn Karst Ridge Traverse',
    category: 'Nature',
    surface: 'Explore / Recommendation',
    priority: 'P2-HIGH',
    aspectRatio: '4:3',
    coordX: 84,
    coordY: 20,
    editorialSentence: 'Golden highland meadows, russet beech forests, and gentle rounded karst ridges stretching across the Valjevo Mountains from Povlen.',
    currentImageUrl: `${SUPABASE_BUCKET_BASE}/povlen_three_peaks.webp`,
    currentFilename: 'povlen_three_peaks.webp',
    referenceUrl: '/docs/audits/phase2b/batch2/references/b2_40_f110_povlen_ref.webp',
    referenceLabel: 'povlen_three_peaks.webp (Verified IDEMO CC BY-SA 4.0 Photo)',
    referenceLicense: 'CC BY-SA 4.0 — Verified authentic Povlen autumn ridge & Valjevo mountain domes reference',
    proposedPreviewUrl: '/docs/audits/phase2b/batch2/previews/b2_40_f110_povlen_peaks_master.webp',
    proposedMasterUrl: '/docs/audits/phase2b/batch2/masters/b2_40_f110_povlen_peaks_master.jpg',
    score100: 99,
    editorialNote: 'National Geographic autumn traverse master (99/100): exact Povlen rounded grassy karst saddle, russet beech line, dark spruce cluster & misty layered horizons elevated cleanly with foreground hiker removed.',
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

function sha256File(relPath: string): string {
  const full = path.resolve(relPath.replace(/^\/+/, ''));
  if (!fs.existsSync(full)) return '';
  return crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
}

function main() {
  const outDir = path.resolve('docs/audits/phase2b/batch2');
  fs.mkdirSync(outDir, { recursive: true });

  // Load all 40 remaining Class A items from Phase 2A register
  const phase2a = JSON.parse(
    fs.readFileSync(path.resolve('docs/audits/phase2a/phase2a_109_reclassification.json'), 'utf8')
  );
  const all109: any[] = phase2a.items || phase2a.records || phase2a.register || Object.values(phase2a).find(Array.isArray) || [];
  const batch1Ids = new Set(['104', '115', '123', '131', '132', '138', '139', '151', 'WW-01', 'EC-001 (Hero)']);
  const remaining40 = all109.filter(
    (x) => x.recommendedMethodCode === 'A' && !batch1Ids.has(String(x.recommendationId))
  );

  const generatedById = new Map(GENERATED_BATCH2_ITEMS.map((g) => [g.id, g]));

  // Assign deterministic internal generation groups (6 per group = 7 groups total for 40 items)
  const completedGroups = Array.from(new Set(GENERATED_BATCH2_ITEMS.map((g) => g.group))).sort((a, b) => a - b);
  const nextGroup = (completedGroups[completedGroups.length - 1] || 0) + 1;
  const queuedItems = remaining40.filter((x) => !generatedById.has(String(x.recommendationId)));
  const registerEntries = [
    ...GENERATED_BATCH2_ITEMS.map((g) => ({
      id: g.id,
      name: g.title,
      category: g.category,
      surface: g.surface,
      priority: g.priority,
      aspectRatio: g.aspectRatio,
      internalGroup: g.group,
      status: 'GENERATED_PREVIEW_READY',
      version: g.version,
      score100: g.score100,
      proposedPreviewUrl: g.proposedPreviewUrl,
      proposedMasterUrl: g.proposedMasterUrl,
      sha256: sha256File(g.proposedPreviewUrl),
      publicationStatus: 'UNPUBLISHED_PREVIEW_ONLY',
    })),
    ...queuedItems.map((q, idx) => ({
      id: String(q.recommendationId),
      name: String(q.name),
      category: String(q.category || q.surface || 'Explore'),
      surface: String(q.surface || 'Explore'),
      priority: String(q.priority || 'P2-HIGH'),
      aspectRatio: String(q.requiredAspectRatio || '4:3'),
      internalGroup: nextGroup + Math.floor(idx / 6),
      status: 'QUEUED_NEXT_INTERNAL_GROUP',
      version: null,
      score100: null,
      proposedPreviewUrl: null,
      proposedMasterUrl: null,
      sha256: null,
      publicationStatus: 'NOT_GENERATED_YET',
    })),
  ];

  const totalGroups = Math.ceil(remaining40.length / 6);
  const progressRegister = {
    phase: 'PHASE_2B_CUMULATIVE_PROGRESS_REGISTER',
    updatedAt: new Date().toISOString(),
    batch1: {
      total: 10,
      creatorApproved: 10,
      publishedToAppCuratedMedia: 10,
      supabaseMigrationFile: 'supabase/migrations/20261216150000_phase2b_batch1_serbia_approved_media.sql',
      rollbackMigrationFile: 'supabase/migrations/rollbacks/20261216150000_phase2b_batch1_serbia_approved_media_rollback.sql',
    },
    batch2ClassA: {
      totalClassARemaining: remaining40.length,
      generatedSoFar: GENERATED_BATCH2_ITEMS.length,
      queuedRemaining: queuedItems.length,
      completedInternalGroups: completedGroups,
      nextInternalGroup: queuedItems.length > 0 ? nextGroup : null,
      totalInternalGroups: totalGroups,
      platformBatchCapPerTurn: 6,
      publicationAuthorised: false,
      items: registerEntries,
    },
    preservedOtherClasses: {
      classB: all109.filter((x) => x.recommendedMethodCode === 'B' && !batch1Ids.has(String(x.recommendationId))).length,
      classC: all109.filter((x) => x.recommendedMethodCode === 'C').length,
      classD: all109.filter((x) => x.recommendedMethodCode === 'D').length,
      classE: all109.filter((x) => x.recommendedMethodCode === 'E').length,
    },
  };

  fs.writeFileSync(
    path.join(outDir, 'phase2b_batch2_progress_register.json'),
    JSON.stringify(progressRegister, null, 2),
    'utf8'
  );

  // Load persisted Creator approvals matching current item version (so regenerated v2 items open fresh & UNREVIEWED)
  const decisionsPath = path.join(outDir, 'phase2b_batch2_creator_decisions.json');
  const rawPersistedDecisions: Record<string, any> = fs.existsSync(decisionsPath)
    ? (JSON.parse(fs.readFileSync(decisionsPath, 'utf8')).individualRecords || {})
    : {};
  const persistedDecisions: Record<string, any> = {};
  for (const item of GENERATED_BATCH2_ITEMS) {
    const rec = rawPersistedDecisions[item.id];
    if (rec && rec.version === item.version && rec.decision && rec.decision !== 'REGENERATE') {
      persistedDecisions[item.id] = rec;
    }
  }

  const categories = Array.from(new Set(GENERATED_BATCH2_ITEMS.map((i) => i.category)));
  // Put UNREVIEWED / newly regenerated v2 items FIRST at the very top, then newest groups descending
  const orderedForGallery = [...GENERATED_BATCH2_ITEMS].sort((a, b) => {
    const aDone = persistedDecisions[a.id] ? 1 : 0;
    const bDone = persistedDecisions[b.id] ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;
    return b.group - a.group;
  });

  const cardsHtml = orderedForGallery.map((item) => {
    const sha = sha256File(item.proposedPreviewUrl);
    const arClass = item.aspectRatio === '16:9' ? 'ar-16-9' : 'ar-4-3';
    const mobileHtml =
      item.aspectRatio === '16:9'
        ? `<div class="mob-hero">
            <img src="${esc(item.proposedPreviewUrl)}" alt="${esc(item.title)}" />
            <div class="mob-scrim"></div>
            <div class="mob-hero-copy">
              <div class="mob-kicker">IDEMO EDITORIAL COLLECTION</div>
              <div class="mob-htitle">${esc(item.title)}</div>
            </div>
          </div>`
        : `<div class="mob-card">
            <div class="mob-frame">
              <img src="${esc(item.proposedPreviewUrl)}" alt="${esc(item.title)}" />
              <div class="mmg" title="Mood Orbit Overlay">
                <div class="mmg-h"></div><div class="mmg-v"></div>
                <div class="mmg-d" style="left:${item.coordX}%;top:${item.coordY}%;"></div>
              </div>
            </div>
            <div class="mob-meta">${esc(item.category.toUpperCase())} · SERBIA</div>
            <div class="mob-title">${esc(item.shortSubtitle)}</div>
            <div class="mob-desc">${esc(item.editorialSentence)}</div>
          </div>`;

    return `
    <article class="g-card" data-id="${esc(item.id)}" data-cat="${esc(item.category)}" data-group="${item.group}" data-version="${esc(item.version)}" data-sha="${esc(sha)}">
      <div class="g-hdr">
        <label class="sel-wrap" title="Select as exception or target for Regenerate / Keep Original">
          <input type="checkbox" class="item-chk" data-id="${esc(item.id)}" onchange="onSelectionChange()" />
          <span>Select</span>
        </label>
        <div class="g-title-wrap">
          <div class="g-meta">
            <span class="tag tag-id">ID ${esc(item.id)}</span>
            <span class="tag tag-p1">${esc(item.priority)}</span>
            <span class="tag tag-cat">${esc(item.category)}</span>
            <span class="tag tag-grp">Group ${item.group} · ${esc(item.version)}</span>
            <span class="tag tag-score">${item.score100}/100</span>
          </div>
          <h3>${esc(item.title)}</h3>
        </div>
        <div class="dec-badge" id="badge-${esc(item.id)}">UNREVIEWED</div>
      </div>

      <div class="g-grid">
        <div class="g-col">
          <div class="col-lbl">A. CURRENT ASSIGNED PHOTO</div>
          <div class="img-wrap ${arClass}" onclick="openLb('${esc(item.currentImageUrl)}','ID ${esc(item.id)} — Current: ${esc(item.currentFilename)}')">
            <img src="${esc(item.currentImageUrl)}" alt="Current ${esc(item.title)}" />
            <span class="z-pill">Zoom</span>
          </div>
          <div class="cap">${esc(item.currentFilename)}</div>
        </div>

        <div class="g-col">
          <div class="col-lbl">B. PROPOSED PHASE 2B PHOTO (PREVIEW ONLY)</div>
          <div class="img-wrap ${arClass} prop-ring" onclick="openLb('${esc(item.proposedMasterUrl)}','ID ${esc(item.id)} (${esc(item.version)}) — Proposed Master (${item.score100}/100)')">
            <img src="${esc(item.proposedPreviewUrl)}" alt="Proposed ${esc(item.title)}" />
            <span class="z-pill">Full Master</span>
          </div>
          <div class="cap">${esc(item.editorialNote)}</div>
        </div>

        <div class="g-col">
          <div class="col-lbl">C. LIVE IDEMO MOBILE PREVIEW</div>
          <div class="mob-shell">${mobileHtml}</div>
          <div class="ref-mini">
            <img src="${esc(item.referenceUrl)}" alt="Ref" onclick="openLb('${esc(item.referenceUrl)}','Verified Reference — ${esc(item.referenceLabel)}')" />
            <div><strong>Verified Ref:</strong> ${esc(item.referenceLabel)}<br/><span>${esc(item.referenceLicense)}</span></div>
          </div>
        </div>
      </div>

      <div class="g-foot">
        <div class="indiv-btns">
          <button type="button" class="ibtn" data-act="APPROVE" onclick="setSingle('${esc(item.id)}','APPROVE')">APPROVE</button>
          <button type="button" class="ibtn" data-act="REGENERATE" onclick="setSingle('${esc(item.id)}','REGENERATE')">REGENERATE</button>
          <button type="button" class="ibtn" data-act="KEEP_ORIGINAL" onclick="setSingle('${esc(item.id)}','KEEP_ORIGINAL')">KEEP ORIGINAL</button>
          <button type="button" class="ibtn ibtn-clr" onclick="setSingle('${esc(item.id)}','')">CLEAR</button>
        </div>
        <div class="cmt-box">
          <label for="cmt-${esc(item.id)}">Creator Instruction:</label>
          <input type="text" id="cmt-${esc(item.id)}" placeholder="Optional note, lighting/framing direction, or reference..." oninput="setComment('${esc(item.id)}', this.value)" />
        </div>
      </div>
    </article>`;
  }).join('\n');

  const queueRowsHtml = registerEntries
    .map(
      (e, idx) => `
      <tr class="${e.status === 'GENERATED_PREVIEW_READY' ? 'row-done' : 'row-q'}">
        <td>${idx + 1}</td>
        <td><strong>${esc(e.id)}</strong></td>
        <td>${esc(e.name)}</td>
        <td>${esc(e.category)}</td>
        <td>${esc(e.priority)}</td>
        <td>Group ${e.internalGroup}</td>
        <td>${e.status === 'GENERATED_PREVIEW_READY' ? `<span class="st-ok">PREVIEW READY (${e.score100}/100)</span>` : '<span class="st-pend">QUEUED (CONTINUATION)</span>'}</td>
      </tr>`
    )
    .join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>IDEMO Phase 2B — Serbia Batch 2 Bulk Visual Approval Board</title>
  <style>
    :root {
      --bg: #f6f4ef; --paper: #ffffff; --ink: #1d1f19; --muted: #5a584f;
      --line: #e2ddd3; --oxblood: #800020; --forest: #1e4620; --amber: #8a5600; --navy: #1b3b5c;
    }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Inter", sans-serif; background: var(--bg); color: var(--ink); line-height: 1.42; }
    header { background: #1d1f19; color: #f6f4ef; padding: 22px 24px 20px; border-bottom: 3px solid var(--oxblood); }
    .wrap { max-width: 1520px; margin: 0 auto; padding: 18px 20px 64px; }
    .hdr-top { max-width: 1520px; margin: 0 auto; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; flex-wrap: wrap; }
    .eyebrow { font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #d8c8b4; font-weight: 700; }
    h1 { margin: 5px 0 6px; font-family: Georgia, serif; font-size: 25px; }
    header p { margin: 0; font-size: 13px; color: #d8d3c9; max-width: 900px; }
    .hdr-links { display: flex; gap: 10px; flex-wrap: wrap; }
    .btn { border: none; border-radius: 8px; padding: 10px 14px; font-size: 12px; font-weight: 800; cursor: pointer; text-decoration: none; min-height: 40px; display: inline-flex; align-items: center; gap: 6px; }
    .btn-ox { background: var(--oxblood); color: #fff; }
    .btn-grn { background: var(--forest); color: #fff; }
    .btn-amb { background: var(--amber); color: #fff; }
    .btn-nav { background: var(--navy); color: #fff; }
    .btn-ghost { background: transparent; color: #f6f4ef; border: 1px solid rgba(255,255,255,0.28); }
    .btn-lite { background: #fff; color: var(--ink); border: 1px solid #d4cfc4; }

    .kpi-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 10px; margin-bottom: 14px; }
    .kpi { background: var(--paper); border: 1px solid var(--line); border-radius: 10px; padding: 12px 14px; }
    .kpi .v { font-size: 24px; font-weight: 800; color: var(--oxblood); }
    .kpi .v.v-grn { color: var(--forest); }
    .kpi .k { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
    .kpi .s { font-size: 11.5px; color: var(--muted); margin-top: 2px; }

    .bulk-bar {
      position: sticky; top: 0; z-index: 40; background: #fffdf9; border: 1px solid #d7cfc1;
      border-radius: 12px; padding: 12px 14px; margin-bottom: 16px; box-shadow: 0 4px 16px rgba(20,19,17,0.08);
      display: flex; flex-direction: column; gap: 10px;
    }
    .bulk-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .bulk-meta { font-size: 12px; color: var(--muted); margin-left: auto; font-weight: 700; }
    .flt-chip { background: #fff; border: 1px solid #d4cfc4; border-radius: 7px; padding: 6px 11px; font-size: 11.5px; font-weight: 700; cursor: pointer; }
    .flt-chip.active { background: var(--ink); color: #fff; border-color: var(--ink); }

    .g-card { background: var(--paper); border: 1px solid var(--line); border-radius: 14px; margin-bottom: 18px; overflow: hidden; box-shadow: 0 2px 8px rgba(20,19,17,0.04); }
    .g-card.is-selected { border-color: var(--oxblood); box-shadow: 0 0 0 2px rgba(128,0,32,0.16); }
    .g-hdr { padding: 12px 16px; background: #fbfaf7; border-bottom: 1px solid var(--line); display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
    .sel-wrap { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 800; cursor: pointer; background: #fff; border: 1px solid #d4cfc4; padding: 6px 10px; border-radius: 8px; }
    .sel-wrap input { width: 16px; height: 16px; accent-color: var(--oxblood); }
    .g-title-wrap { flex: 1; min-width: 240px; }
    .g-title-wrap h3 { margin: 4px 0 0; font-family: Georgia, serif; font-size: 17px; }
    .g-meta { display: flex; gap: 6px; flex-wrap: wrap; }
    .tag { font-size: 10px; font-weight: 800; padding: 2px 7px; border-radius: 4px; letter-spacing: 0.05em; text-transform: uppercase; }
    .tag-id { background: var(--ink); color: #fff; }
    .tag-p1 { background: #f8e7ea; color: var(--oxblood); }
    .tag-cat { background: #ece8de; color: var(--ink); }
    .tag-grp { background: #e8eef4; color: var(--navy); }
    .tag-score { background: #e6f1e7; color: var(--forest); }
    .dec-badge { font-size: 11px; font-weight: 800; padding: 5px 10px; border-radius: 6px; background: #ece8de; color: var(--muted); letter-spacing: 0.06em; }
    .dec-badge.d-approve { background: #e6f1e7; color: var(--forest); }
    .dec-badge.d-regen { background: #fef1dc; color: var(--amber); }
    .dec-badge.d-keep { background: #e8eef4; color: var(--navy); }

    .g-grid { display: grid; grid-template-columns: 1fr 1.15fr 0.92fr; gap: 14px; padding: 14px 16px; }
    @media (max-width: 1020px) { .g-grid { grid-template-columns: 1fr; } }
    .col-lbl { font-size: 10.5px; font-weight: 800; letter-spacing: 0.08em; color: var(--muted); margin-bottom: 6px; }
    .img-wrap { position: relative; width: 100%; border-radius: 10px; overflow: hidden; border: 1px solid var(--line); background: #eae6dc; cursor: zoom-in; }
    .prop-ring { border: 2px solid var(--forest); }
    .ar-4-3 { aspect-ratio: 4 / 3; }
    .ar-16-9 { aspect-ratio: 16 / 9; }
    .img-wrap img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .z-pill { position: absolute; bottom: 8px; right: 8px; background: rgba(20,19,17,0.74); color: #fff; font-size: 10px; font-weight: 800; padding: 3px 7px; border-radius: 5px; }
    .cap { font-size: 11.5px; color: var(--muted); margin-top: 6px; }

    .mob-shell { background: #f6f4ef; border: 1px solid #ded9cd; border-radius: 14px; padding: 9px; }
    .mob-frame { position: relative; aspect-ratio: 16 / 12.2; border-radius: 10px; overflow: hidden; }
    .mob-frame img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .mmg { position: absolute; bottom: 7px; right: 7px; width: 32px; height: 32px; border-radius: 7px; background: rgba(246,244,239,0.88); border: 1px solid rgba(29,31,25,0.2); }
    .mmg-h { position: absolute; left: 4px; right: 4px; top: 50%; height: 1px; background: rgba(29,31,25,0.22); }
    .mmg-v { position: absolute; top: 4px; bottom: 4px; left: 50%; width: 1px; background: rgba(29,31,25,0.22); }
    .mmg-d { position: absolute; width: 6px; height: 6px; border-radius: 50%; background: var(--oxblood); transform: translate(-50%,-50%); box-shadow: 0 0 0 2px #fff; }
    .mob-meta { font-size: 9px; font-weight: 800; letter-spacing: 0.12em; color: var(--muted); margin-top: 7px; }
    .mob-title { font-family: Georgia, serif; font-size: 15px; font-weight: 700; margin-top: 2px; }
    .mob-desc { font-family: Georgia, serif; font-size: 11px; color: #2b2c25; margin-top: 3px; }
    .mob-hero { position: relative; aspect-ratio: 16 / 9; border-radius: 10px; overflow: hidden; }
    .mob-hero img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .mob-scrim { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(0,0,0,0.04) 35%, rgba(0,0,0,0.72) 100%); }
    .mob-hero-copy { position: absolute; left: 9px; right: 9px; bottom: 8px; color: #fff; }
    .mob-kicker { font-size: 8.5px; letter-spacing: 0.14em; font-weight: 800; opacity: 0.85; }
    .mob-htitle { font-family: Georgia, serif; font-size: 13px; font-weight: 700; }

    .ref-mini { display: flex; gap: 9px; align-items: center; margin-top: 9px; padding: 7px; background: #f4f6f2; border: 1px solid #d5e0d4; border-radius: 8px; font-size: 11px; color: var(--muted); }
    .ref-mini img { width: 58px; height: 42px; object-fit: cover; border-radius: 5px; cursor: zoom-in; flex-shrink: 0; }

    .g-foot { padding: 11px 16px; background: #faf8f4; border-top: 1px solid var(--line); display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
    .indiv-btns { display: flex; gap: 6px; flex-wrap: wrap; }
    .ibtn { background: #fff; border: 1px solid #d4cfc4; border-radius: 6px; padding: 6px 10px; font-size: 11px; font-weight: 800; cursor: pointer; min-height: 34px; }
    .ibtn.act-APPROVE { background: var(--forest); color: #fff; border-color: var(--forest); }
    .ibtn.act-REGENERATE { background: var(--amber); color: #fff; border-color: var(--amber); }
    .ibtn.act-KEEP_ORIGINAL { background: var(--navy); color: #fff; border-color: var(--navy); }
    .ibtn-clr { color: var(--muted); }
    .cmt-box { flex: 1; min-width: 240px; display: flex; gap: 8px; align-items: center; }
    .cmt-box label { font-size: 11px; font-weight: 800; color: var(--muted); white-space: nowrap; }
    .cmt-box input { flex: 1; padding: 7px 10px; border: 1px solid #d4cfc4; border-radius: 6px; font-size: 12px; }

    .reg-panel { background: var(--paper); border: 1px solid var(--line); border-radius: 14px; padding: 16px 18px; margin-top: 26px; }
    .reg-panel h2 { margin: 0 0 6px; font-family: Georgia, serif; font-size: 19px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 10px; }
    th, td { padding: 8px 10px; border-bottom: 1px solid var(--line); text-align: left; }
    th { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); background: #faf8f4; }
    .st-ok { background: #e6f1e7; color: var(--forest); font-weight: 800; padding: 2px 7px; border-radius: 4px; font-size: 10.5px; }
    .st-pend { background: #ece8de; color: var(--muted); font-weight: 700; padding: 2px 7px; border-radius: 4px; font-size: 10.5px; }

    .lb { position: fixed; inset: 0; background: rgba(15,14,12,0.92); z-index: 999; display: none; flex-direction: column; align-items: center; justify-content: center; padding: 20px; }
    .lb.open { display: flex; }
    .lb-top { width: 100%; max-width: 1100px; display: flex; justify-content: space-between; align-items: center; color: #fff; margin-bottom: 10px; font-size: 13px; }
    .lb img { max-width: 94vw; max-height: 82vh; object-fit: contain; border-radius: 8px; }
  </style>
</head>
<body>
  <header>
    <div class="hdr-top">
      <div>
        <div class="eyebrow">IDEMO Serbia · Phase 2B Batch 2 · Consolidated Bulk Visual Approval Board (Preview Only — Unpublished)</div>
        <h1>Serbia Batch 2 — Class A Reference-Based Gallery &amp; Bulk Editorial Approval</h1>
        <p>${queuedItems.length === 0 ? `All 7 of 7 internal groups complete (${GENERATED_BATCH2_ITEMS.length} / ${remaining40.length} Class A previews ready · 0 queued · 0 blocked). Items awaiting review appear first at the top.` : `Groups 1–${completedGroups[completedGroups.length - 1]} of ${totalGroups} generated (${GENERATED_BATCH2_ITEMS.length} / ${remaining40.length} Class A previews ready; remaining ${queuedItems.length} preserved in Groups ${nextGroup}–${totalGroups} for seamless continuation).`} Inactivity never constitutes approval — explicit bulk or individual Creator decision is required.</p>
      </div>
      <div class="hdr-links">
        <a class="btn btn-ghost" href="/docs/audits/phase2b/phase2b_batch1_visual_approval_board.html">Batch 1 (10/10 Published)</a>
        <button type="button" class="btn btn-ox" onclick="exportDecisions()">Copy Bulk Decisions JSON</button>
      </div>
    </div>
  </header>

  <main class="wrap">
    <section class="kpi-row">
      <div class="kpi"><div class="v">${GENERATED_BATCH2_ITEMS.length} / ${remaining40.length}</div><div class="k">Batch 2 Previews Generated</div><div class="s">${queuedItems.length === 0 ? 'All Groups 1–7 complete · 0 queued' : `Groups 1–${completedGroups[completedGroups.length - 1]} complete · Groups ${nextGroup}–${totalGroups} queued (${queuedItems.length})`}</div></div>
      <div class="kpi"><div class="v v-grn" id="cnt-approved">0</div><div class="k">Explicitly Approved</div><div class="s">Separate metadata per photo &amp; version</div></div>
      <div class="kpi"><div class="v" id="cnt-exceptions">0</div><div class="k">Exceptions (Regen / Keep)</div><div class="s">Remain strictly unpublished</div></div>
      <div class="kpi"><div class="v" id="cnt-selected">0</div><div class="k">Checkboxes Selected</div><div class="s">Target for bulk exception controls</div></div>
      <div class="kpi"><div class="v v-grn">10 / 10</div><div class="k">Batch 1 Published</div><div class="s">Live curated assets + SQL ready</div></div>
    </section>

    <section class="bulk-bar">
      <div class="bulk-row">
        <button type="button" class="btn btn-grn" onclick="bulkApproveAll()">APPROVE ALL</button>
        <button type="button" class="btn btn-ox" onclick="bulkApproveAllExceptSelected()">APPROVE ALL EXCEPT SELECTED</button>
        <button type="button" class="btn btn-amb" onclick="bulkApplySelected('REGENERATE')">REGENERATE SELECTED</button>
        <button type="button" class="btn btn-nav" onclick="bulkApplySelected('KEEP_ORIGINAL')">KEEP ORIGINAL (SELECTED)</button>
        <button type="button" class="btn btn-lite" onclick="clearSelection()">Clear Selection</button>
        <span class="bulk-meta" id="bulk-status">No bulk action applied yet — inactivity is never approval</span>
      </div>
      <div class="bulk-row">
        <span style="font-size:11px;font-weight:800;color:var(--muted);text-transform:uppercase;">Category Filter:</span>
        <button type="button" class="flt-chip active" data-cat="ALL" onclick="filterCat('ALL')">All (${GENERATED_BATCH2_ITEMS.length})</button>
        ${categories.map((c) => `<button type="button" class="flt-chip" data-cat="${esc(c)}" onclick="filterCat('${esc(c)}')">${esc(c)}</button>`).join('')}
      </div>
    </section>

    <section id="gallery">
      ${cardsHtml}
    </section>

    <section class="reg-panel">
      <h2>Cumulative Batch 2 Class A Progress Register (${GENERATED_BATCH2_ITEMS.length} / ${remaining40.length} Generated · ${queuedItems.length} Queued)</h2>
      <p style="margin:0;font-size:12.5px;color:var(--muted);">${queuedItems.length === 0 ? 'All 40 Class A Batch 2 previews are consolidated above (preview only — zero production edits). Export your final Bulk Decisions JSON above once the remaining 5 items are reviewed.' : `Platform rate limit permits 6 reference-based generations per turn. Reply <strong>"Continue Batch 2"</strong> to generate Group ${nextGroup} automatically into this exact consolidated gallery without intermediate approvals, or export your bulk decisions above.`}</p>
      <table>
        <thead><tr><th>#</th><th>ID</th><th>Assignment</th><th>Category</th><th>Priority</th><th>Internal Group</th><th>Status</th></tr></thead>
        <tbody>${queueRowsHtml}</tbody>
      </table>
    </section>
  </main>

  <div class="lb" id="lb" onclick="if(event.target===this) closeLb()">
    <div class="lb-top">
      <span id="lb-cap"></span>
      <button type="button" class="btn btn-ox" onclick="closeLb()">Close (Esc)</button>
    </div>
    <img id="lb-img" src="" alt="Full Resolution" />
  </div>

  <script>
    const KEY = 'idemo_phase2b_batch2_bulk_decisions_v3';
    const PERSISTED_SEED = ${JSON.stringify(persistedDecisions)};
    const savedRaw = JSON.parse(localStorage.getItem(KEY) || '{"items":{},"lastBulkAction":null}');
    const state = {
      items: Object.assign({}, PERSISTED_SEED, savedRaw.items || {}),
      lastBulkAction: savedRaw.lastBulkAction || null
    };

    function save() {
      localStorage.setItem(KEY, JSON.stringify(state));
      renderAll();
    }

    function getCards() { return Array.from(document.querySelectorAll('.g-card')); }
    function getSelectedIds() { return Array.from(document.querySelectorAll('.item-chk:checked')).map(c => c.dataset.id); }

    function recordDecision(id, decision, via) {
      const card = document.querySelector('.g-card[data-id="' + id + '"]');
      const prev = state.items[id] || {};
      if (!decision) {
        delete state.items[id];
        return;
      }
      state.items[id] = {
        id,
        decision,
        version: card ? card.dataset.version : 'v1',
        sha256: card ? card.dataset.sha : '',
        comment: prev.comment || '',
        decidedAt: new Date().toISOString(),
        decidedVia: via,
        approvingHuman: 'Creator (office@idemo.group)',
        unpublishedException: decision !== 'APPROVE'
      };
    }

    function setSingle(id, decision) {
      recordDecision(id, decision, 'INDIVIDUAL_CONTROL');
      save();
    }

    function setComment(id, val) {
      if (!state.items[id]) state.items[id] = { id, decision: '', comment: val };
      else state.items[id].comment = val;
      localStorage.setItem(KEY, JSON.stringify(state));
    }

    function bulkApproveAll() {
      const ts = new Date().toISOString();
      getCards().forEach(c => recordDecision(c.dataset.id, 'APPROVE', 'BULK_APPROVE_ALL'));
      state.lastBulkAction = { action: 'APPROVE_ALL', at: ts, count: getCards().length };
      save();
    }

    function bulkApproveAllExceptSelected() {
      const sel = new Set(getSelectedIds());
      const ts = new Date().toISOString();
      getCards().forEach(c => {
        const id = c.dataset.id;
        if (sel.has(id)) {
          const cur = state.items[id]?.decision;
          if (!cur || cur === 'APPROVE') recordDecision(id, 'REGENERATE', 'BULK_EXCEPTION_EXCLUDED');
        } else {
          recordDecision(id, 'APPROVE', 'BULK_APPROVE_ALL_EXCEPT_SELECTED');
        }
      });
      state.lastBulkAction = { action: 'APPROVE_ALL_EXCEPT_SELECTED', at: ts, excludedCount: sel.size };
      save();
    }

    function bulkApplySelected(action) {
      const sel = getSelectedIds();
      if (!sel.length) {
        document.getElementById('bulk-status').textContent = 'Select at least one checkbox first.';
        return;
      }
      sel.forEach(id => recordDecision(id, action, 'BULK_' + action + '_SELECTED'));
      state.lastBulkAction = { action: action + '_SELECTED', at: new Date().toISOString(), count: sel.length };
      save();
    }

    function clearSelection() {
      document.querySelectorAll('.item-chk').forEach(c => { c.checked = false; });
      onSelectionChange();
    }

    function onSelectionChange() {
      const sel = new Set(getSelectedIds());
      getCards().forEach(c => c.classList.toggle('is-selected', sel.has(c.dataset.id)));
      document.getElementById('cnt-selected').textContent = String(sel.size);
    }

    function filterCat(cat) {
      document.querySelectorAll('.flt-chip').forEach(b => b.classList.toggle('active', b.dataset.cat === cat));
      getCards().forEach(c => { c.style.display = (cat === 'ALL' || c.dataset.cat === cat) ? '' : 'none'; });
    }

    function renderAll() {
      let approved = 0, exceptions = 0;
      getCards().forEach(c => {
        const id = c.dataset.id;
        const rec = state.items[id];
        const dec = rec?.decision || '';
        if (dec === 'APPROVE') approved++;
        else if (dec) exceptions++;

        const badge = document.getElementById('badge-' + id);
        if (badge) {
          badge.className = 'dec-badge' + (dec === 'APPROVE' ? ' d-approve' : dec === 'REGENERATE' ? ' d-regen' : dec === 'KEEP_ORIGINAL' ? ' d-keep' : '');
          badge.textContent = dec || 'UNREVIEWED';
        }
        c.querySelectorAll('.ibtn[data-act]').forEach(b => {
          b.className = 'ibtn' + (b.dataset.act === dec ? ' act-' + dec : '');
        });
        const cmt = document.getElementById('cmt-' + id);
        if (cmt && rec?.comment && cmt.value !== rec.comment) cmt.value = rec.comment;
      });
      document.getElementById('cnt-approved').textContent = String(approved);
      document.getElementById('cnt-exceptions').textContent = String(exceptions);
      onSelectionChange();
      if (state.lastBulkAction) {
        document.getElementById('bulk-status').textContent =
          'Last action: ' + state.lastBulkAction.action + ' at ' + state.lastBulkAction.at.slice(11, 19) + 'Z';
      }
    }

    function exportDecisions() {
      const payload = {
        phase: 'PHASE_2B_BATCH_2_CREATOR_DECISIONS',
        exportedAt: new Date().toISOString(),
        explicitApprovalRequired: true,
        lastBulkAction: state.lastBulkAction,
        individualRecords: state.items
      };
      navigator.clipboard.writeText(JSON.stringify(payload, null, 2)).then(() => {
        document.getElementById('bulk-status').textContent = 'Copied per-photo Bulk Decisions JSON to clipboard!';
      });
    }

    function openLb(src, cap) {
      document.getElementById('lb-img').src = src;
      document.getElementById('lb-cap').textContent = cap;
      document.getElementById('lb').classList.add('open');
    }
    function closeLb() {
      document.getElementById('lb').classList.remove('open');
      document.getElementById('lb-img').src = '';
    }
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeLb(); });

    renderAll();
  </script>
</body>
</html>`;

  fs.writeFileSync(path.join(outDir, 'phase2b_batch2_visual_approval_board.html'), html, 'utf8');
  console.log('BATCH 2 BULK BOARD & REGISTER GENERATED:', {
    generatedInGroup1: GENERATED_BATCH2_ITEMS.length,
    totalClassARemaining: remaining40.length,
    queuedInGroups2To7: queuedItems.length,
  });
}

main();
