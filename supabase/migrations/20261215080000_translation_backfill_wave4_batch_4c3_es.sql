-- =============================================================================
-- IDEMO — TRANSLATION BACKFILL WAVE 4, BATCH 4C-3: SPANISH (ES) COMPLETION — 50 RS RECOMMENDATIONS
-- Migration: 20261215080000_translation_backfill_wave4_batch_4c3_es.sql
--
-- Scope: 50 published explicit-RS recommendations × 4 core fields (200 fields), locale 'es'.
-- Safeguards:
--   - Atomic (BEGIN ... COMMIT), pg_advisory_xact_lock(2026121508).
--   - Reuses shared private RLS-locked provenance table:
--       public.translation_backfill_wave4_backup_20261215 (batch_id = '4C-3').
--   - Blank/null/missing-only: NEVER overwrites existing non-empty translations.
--   - Strict explicit RS isolation & JSONB type safety (aborts on type anomaly).
--   - Zero mutations to imagery, publication flags, coordinates, or other locales.
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.translation_backfill_wave4_backup_20261215 (
  batch_id TEXT NOT NULL CHECK (batch_id IN ('4C-1', '4C-2', '4C-3', '4C-4', '4C-5', '4C-6')),
  target_table TEXT NOT NULL CHECK (target_table = 'recommendations'),
  target_row_id TEXT NOT NULL CHECK (BTRIM(target_row_id) <> ''),
  country_code VARCHAR(2) NOT NULL CHECK (country_code = 'RS'),
  locale TEXT NOT NULL CHECK (locale IN ('sr', 'hu', 'de', 'es', 'ru', 'zh')),
  target_storage TEXT NOT NULL CHECK (target_storage IN ('jsonb', 'column')),
  field_path TEXT NOT NULL CHECK (BTRIM(field_path) <> ''),
  operation_kind TEXT NOT NULL CHECK (operation_kind IN ('missing_fill', 'placeholder_replace', 'title_refine', 'sr_mirror_sync')),
  row_translations_was_null BOOLEAN NOT NULL DEFAULT FALSE,
  locale_existed_before BOOLEAN NOT NULL DEFAULT FALSE,
  field_existed_before BOOLEAN NOT NULL,
  previous_value JSONB,
  promoted_value TEXT NOT NULL CHECK (BTRIM(promoted_value) <> ''),
  migrated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (batch_id, target_table, target_row_id, locale, target_storage, field_path),
  CONSTRAINT chk_wave4_backup_prev_value_consistency CHECK (
    (field_existed_before = FALSE AND previous_value IS NULL)
    OR (field_existed_before = TRUE AND previous_value IS NOT NULL)
  )
);

ALTER TABLE public.translation_backfill_wave4_backup_20261215 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.translation_backfill_wave4_backup_20261215 FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.translation_backfill_wave4_backup_20261215 TO service_role;

DO $wave4_4c_3_forward$
DECLARE
  v_batch_id CONSTANT TEXT := '4C-3';
  v_locale CONSTANT TEXT := 'es';
  v_payload CONSTANT JSONB := $payload_4c_3$
{
  "103": {
    "title": "El karst salvaje del este de Serbia (Cañón de Lazar y Cuevas de Zlot)",
    "shortDescription": "Explora el Cañón de Lazar, el más profundo y extenso del este de Serbia, junto con las impresionantes cuevas de Zlot: un ecosistema kárstico salvaje de miradores espectaculares, rica biodiversidad y galerías prehistóricas.",
    "longDescription": "El Cañón de Lazar es una espectacular garganta caliza excavada en las estribaciones orientales de las montañas Kučaj. Como el cañón más profundo del este de Serbia, sus paredes verticales albergan flora y fauna terciarias únicas. Combinado con las Cuevas de Zlot —en especial Lazareva Pećina, célebre por sus restos antiguos de homínidos, huesos fósiles de oso cavernario y galerías intactas de estalactitas—, ofrece una escapada inolvidable al corazón kárstico del país.",
    "location": "Cerca de Bor"
  },
  "109": {
    "title": "Entre dos montañas (Jornada activa en la Garganta de Ovčar-Kablar)",
    "shortDescription": "Un día de naturaleza en la garganta conocida como el «Monte Athos serbio», combinando senderismo entre meandros dramáticos con visitas a monasterios ocultos en el bosque.",
    "longDescription": "La Garganta de Ovčar-Kablar, esculpida por el río Morava Occidental entre los picos Ovčar y Kablar, es célebre por sus diez monasterios medievales levantados junto a los acantilados durante la época otomana. La región entrelaza naturaleza intacta y profunda herencia espiritual en una ruta activa de senderos sinuosos, manantiales minerales y arquitectura histórica en piedra.",
    "location": "Cerca de Čačak"
  },
  "113": {
    "title": "Una mañana entre aves (Carska Bara)",
    "shortDescription": "Un espectacular humedal en Voivodina hogar de cientos de especies de aves migratorias, ideal para paseos silenciosos en barca y fotografía entre campos de nenúfares.",
    "longDescription": "Carska Bara («El Estanque Imperial») es un extraordinario ecosistema de marismas junto al río Begej. Refugio de más de 250 especies de aves, entre ellas garzas y cormoranes poco comunes, cuenta con protección internacional Ramsar. Los recorridos en barca se deslizan por canales serenos bajo túneles de sauces, regalando una mañana de avistamiento de aves, luz suave y calma absoluta.",
    "location": "Cerca de Zrenjanin"
  },
  "117": {
    "title": "Fin de semana de descubrimiento en el este de Serbia",
    "shortDescription": "Un circuito natural seleccionado a través de los frondosos bosques, acantilados calizos y manantiales caudalosos del este de Serbia.",
    "longDescription": "Concebido como un recorrido completo por carretera, este itinerario une algunos de los enclaves naturales más admirables del este de Serbia, como el manantial de Krupaj, la garganta de Ždrelo y la cascada de Veliki Buk. En el camino se descubren antiguas tradiciones valacas, paisajes kársticos sorprendentes y tabernas de montaña con miel de Homolje y queso de oveja.",
    "location": "Este de Serbia"
  },
  "125": {
    "title": "La Serbia real en medio día (Oplenac y la Bodega Real)",
    "shortDescription": "Visita el deslumbrante mausoleo real de mármol blanco de la dinastía Karađorđević en Topola, que resguarda una de las mayores colecciones de mosaicos del mundo.",
    "longDescription": "En lo alto de la colina de Oplenac, la iglesia de San Jorge alberga los sepulcros de la familia real serbia y yugoslava. Su interior deslumbra con 40 millones de teselas en 15.000 matices que reproducen frescos de los monasterios medievales más notables de Serbia. La visita se completa con la histórica Bodega Real, fundada en 1930 entre las soleadas laderas de Šumadija.",
    "location": "Topola"
  },
  "126": {
    "title": "Niš a través de su gente",
    "shortDescription": "Una ruta cultural narrativa por las múltiples capas históricas de la mayor ciudad del sur de Serbia, desde su legado imperial romano hasta memorias más recientes.",
    "longDescription": "Este recorrido cultural sumerge al viajero en la memoria viva de Niš. Incluye Mediana, la lujosa residencia veraniega del emperador Constantino el Grande; la conmovedora Torre de las Calaveras (Ćele Kula), erigida por fuerzas otomanas en 1809; y la histórica Fortaleza de Niš, tejiendo un relato equilibrado de historia, memoria familiar y cálida hospitalidad del sur serbio.",
    "location": "Niš"
  },
  "129": {
    "title": "Serbia antes de las multitudes",
    "shortDescription": "Una ruta medieval cuidadosamente trazada hacia fortalezas apartadas y tesoros arquitectónicos poco frecuentados.",
    "longDescription": "Pensada para viajeros que buscan autenticidad sin prisas, esta ruta recorre joyas arquitectónicas y defensivas fuera de los circuitos habituales, como las ruinas en lo alto del risco de Soko Grad y el monasterio de Mileševa, célebre por el fresco del «Ángel Blanco». Sus valles serenos regalan sosiego y un contacto honesto con la historia medieval serbia.",
    "location": "Serbia central y meridional"
  },
  "136": {
    "title": "Uvas autóctonas de Fruška Gora (Ruta de pequeñas bodegas)",
    "shortDescription": "Una ruta panorámica con catas en bodegas familiares de autor dedicadas a variedades autóctonas como Grašac y Sila.",
    "longDescription": "Lejos de las grandes fincas comerciales, esta experiencia abre las mesas privadas de cata de los pequeños viticultores de Fruška Gora. Descubre el renacimiento de la Grašac —una antigua variedad blanca— junto a ensamblajes modernos moldeados por el microclima del Danubio, maridados con pan casero, embutidos locales y paseos entre viñedos al atardecer.",
    "location": "Laderas de Fruška Gora"
  },
  "143": {
    "title": "Belgrado con ojos de arquitecto (Ruta de diseño y modernismo)",
    "shortDescription": "Un paseo urbano centrado en la evolución arquitectónica de Belgrado, desde detalles modernistas hasta bloques brutalistas y galerías contemporáneas.",
    "longDescription": "Más allá del recorrido turístico clásico, este paseo lee el tejido urbano de Belgrado a través de sus hitos arquitectónicos. El itinerario enlaza fachadas secesionistas del centro histórico, la arquitectura moderna de las plazas de posguerra y activas galerías contemporáneas que narran la historia del diseño en Serbia.",
    "location": "Belgrado"
  },
  "144": {
    "title": "Subotica al caer la noche",
    "shortDescription": "Contempla las joyas modernistas de Subotica iluminadas bajo una cálida luz nocturna, seguidas de una cena tranquila y refinada.",
    "longDescription": "Al caer el sol, el espectacular Ayuntamiento, la Sinagoga y las fachadas secesionistas de Subotica se iluminan con focos cálidos que realzan cada relieve. El resultado es un paseo sereno y cinematográfico que culmina a la perfección con una copa de vino local y una cena pausada en el elegante norte de Serbia.",
    "location": "Subotica"
  },
  "147": {
    "title": "El sur de Serbia sin prisa (Prolom Banja y entorno natural)",
    "shortDescription": "Un apacible refugio de bienestar famoso por su agua mineral altamente alcalina de Prolom, unido a paseos sosegados entre antiguos riscos volcánicos.",
    "longDescription": "Rodeado por las verdes colinas del monte Radan en el sur de Serbia, Prolom Banja es apreciado por la pureza de su agua mineral de baja mineralización, sus programas de bienestar, senderos boscosos e iglesias de piedra. Combinado con una visita a los pilares geológicos de Đavolja Varoš, propone un viaje pausado de descanso y descubrimiento natural.",
    "location": "Sur de Serbia"
  },
  "149": {
    "title": "Museo de Arte Contemporáneo de Belgrado",
    "shortDescription": "El principal espacio de Belgrado dedicado al arte moderno y contemporáneo yugoslavo y serbio de los siglos XX y XXI, en un célebre icono modernista de 1965 en el parque Ušće.",
    "longDescription": "Diseñado por Ivanka Raspopović e Ivan Antić e inaugurado en 1965, el Museo de Arte Contemporáneo de Belgrado (MSUB) es una obra maestra del modernismo yugoslavo. Situado en la confluencia del Sava y el Danubio en el parque Ušće, sus seis cubos cristalinos interconectados se llenan de luz natural cenital. Su colección de más de 8.000 obras recorre las vanguardias, el surrealismo y el arte conceptual desde 1900 hasta hoy.",
    "location": "Parque Ušće, Belgrado"
  },
  "150": {
    "title": "Residencia de la Princesa Ljubica",
    "shortDescription": "Una auténtica residencia principesca del siglo XIX en el histórico barrio de Kosančićev Venac que funde raíces balcánico-otomanas con interiores centroeuropeos.",
    "longDescription": "Construida entre 1829 y 1831 por orden del príncipe Miloš Obrenović para su familia y la princesa Ljubica, esta residencia es un monumento clave en la transición arquitectónica de Belgrado. Ubicada en Kosančićev Venac junto a la catedral de San Miguel, combina elementos balcánico-otomanos tradicionales —como la divanhana y los miradores salientes— con salones de gusto clasicista europeo. Hoy, como parte del Museo de la Ciudad de Belgrado, exhibe mobiliario original del siglo XIX, salones Biedermeier y retratos históricos.",
    "location": "Kosančićev Venac, Belgrado"
  },
  "151": {
    "title": "Torre Nebojša",
    "shortDescription": "Una monumental torre de artillería del siglo XV al pie de la Fortaleza de Belgrado que custodiaba la puerta fluvial del Danubio y hoy alberga exposiciones multimedia sobre la libertad en los Balcanes.",
    "longDescription": "Construida hacia 1460 bajo el rey húngaro Matías Corvino, la Torre Nebojša es la torre artillera medieval mejor conservada de la Ciudad Baja de la Fortaleza de Belgrado. Junto a la puerta fluvial del Sava y el Danubio, este bastión octogonal de cuatro plantas fue vital frente a los asedios otomanos. Siglos después sirvió como célebre prisión otomana, donde el héroe griego Rigas Feraios fue ejecutado en 1798. Hoy ofrece una moderna exposición multimedia en cuatro niveles sobre la defensa del Danubio y las luchas balcánicas por la independencia.",
    "location": "Ciudad Baja, Fortaleza de Belgrado"
  },
  "152": {
    "title": "Galería de la Matica Srpska",
    "shortDescription": "El tesoro cultural de Novi Sad, con tres siglos de bellas artes serbias desde iconos posbizantinos hasta el modernismo del siglo XX.",
    "longDescription": "Fundada en Pest en 1826, la Matica Srpska es la institución cultural y científica más antigua del pueblo serbio; su galería de arte se creó en 1847 y se trasladó a Novi Sad en 1864. Alojada en un elegante edificio neoclásico en Trg Galerija, custodia más de 10.000 obras de los siglos XVIII al XX, entre ellas valiosos iconos posbizantinos, obras maestras Biedermeier y románticas de Uroš Predić y Paja Jovanović, y pintura moderna temprana. Destaca por su curaduría cercana, estaciones táctiles y programas educativos.",
    "location": "Trg Galerija, Novi Sad"
  },
  "153": {
    "title": "Mezquita Bajrakli",
    "shortDescription": "La única mezquita otomana histórica que pervive en Belgrado, erigida hacia 1575 en el histórico barrio de Dorćol con auténtica arquitectura islámica en piedra.",
    "longDescription": "Construida alrededor de 1575 durante el dominio otomano, la Mezquita Bajrakli es la única mezquita histórica activa que permanece de las más de doscientas que existieron en Belgrado. Ubicada en la calle Gospodar Jevremova, en el barrio histórico de Dorćol, su edificio de piedra de una sola cúpula y minarete exhibe proporciones otomanas clásicas. Conocida como la «Mezquita de la Bandera» por la señal que aquí se izaba para llamar a la oración en toda la ciudad, sigue siendo un vivo testimonio de la herencia multirreligiosa belgradense.",
    "location": "Dorćol, Belgrado"
  },
  "154": {
    "title": "Sala Arqueológica del Museo Nacional de Niš",
    "shortDescription": "Un concentrado cofre arqueológico en el centro de Niš que resguarda extraordinarias piezas imperiales romanas procedentes de Naissus y Mediana.",
    "longDescription": "Ubicada en la calle Nikole Pašića 59, en pleno centro de Niš, la Sala Arqueológica del Museo Nacional presenta el rico legado de la región desde el Neolítico hasta la Edad Media. El corazón de la colección reúne piezas imperiales romanas de primer orden halladas en la antigua Naissus y la villa imperial de Mediana —estatuas de mármol de Asclepio e Higía, cascos militares de bronce, joyas de oro, monedas e inscripciones de la época de Constantino—, formando el complemento ideal para visitar Mediana.",
    "location": "Centro de Niš"
  },
  "155": {
    "title": "Majkin Salaš (Palić / Subotica)",
    "shortDescription": "Una finca rural emblemática del norte de Bačka cerca del lago Palić, con cocina pausada de Voivodina, rakija casera, música de tamburica y extensos huertos.",
    "longDescription": "Extendido sobre varias hectáreas de huertos y tierras de cultivo cerca de Palić, Majkin Salaš conserva el estilo de vida genuino de las haciendas tradicionales de Bačka. Construido en adobe, madera y materiales naturales, sirve platos icónicos como gulash en olla de barro, sopa de pescado (riblja čorba), pan horneado en casa y strudel de amapola, acompañados de destilados de fruta y tamburica en directo.",
    "location": "Palić / Subotica"
  },
  "156": {
    "title": "Perkov Salaš (Neradin, Fruška Gora)",
    "shortDescription": "Una íntima finca etnográfica familiar en las laderas meridionales de Fruška Gora, célebre por sus recetas heredadas, mermeladas caseras y hospitalidad de Srem.",
    "longDescription": "Enclavado en la aldea de Neradin, en Fruška Gora, Perkov Salaš es una auténtica hacienda de Srem rodeada de viñedos y ciruelos. Cuidada por la familia Šević, conserva utensilios centenarios, tejidos artesanales y cocinas de hogar abierto donde se sirven guisos lentos de Srem, pan casero y embutidos tradicionales junto a zumo de saúco y vino Bermet.",
    "location": "Neradin, Fruška Gora"
  },
  "157": {
    "title": "Complejo Etnográfico Sunčana Reka (Río Drina)",
    "shortDescription": "Un apacible refugio ribereño a orillas del esmeralda río Drina, con trucha fresca, cordero bajo campana y hospitalidad tradicional de Podrinje.",
    "longDescription": "Situado directamente en la ribera del río Drina entre Banja Koviljača y el monte Gučevo, Sunčana Reka es un amplio complejo etnográfico levantado en piedra natural, madera y ladrillo. En sus terrazas de madera sobre el río se disfrutan especialidades de Podrinje como trucha fresca del Drina, cordero asado lentamente bajo campana (sač), proja casera y kajmak.",
    "location": "Banja Koviljača / Río Drina"
  },
  "158": {
    "title": "Moravski Konaci (Velika Plana)",
    "shortDescription": "Una aldea de madera restaurada del siglo XIX junto a un lago en el centro de Serbia, con asados de Šumadija, col de boda y vinos regionales.",
    "longDescription": "Situado cerca de Velika Plana en el valle del Gran Morava, Moravski Konaci recrea un pueblo serbio del siglo XIX con cabañas tradicionales de madera, una iglesia de madera, un molino de agua y un lago central. Su restaurante junto al agua sirve clásicos de Šumadija como cerdo asado, svadbarski kupus en vasija de barro, sopa de ternera y pogača recién hecha con kajmak.",
    "location": "Velika Plana"
  },
  "159": {
    "title": "Salaš Katai (Mali Iđoš)",
    "shortDescription": "Una vibrante hacienda multicultural en el corazón de Bačka que reúne tradiciones festivas húngaras y serbias, panadería tradicional y carros de caballos.",
    "longDescription": "Ubicado en Mali Iđoš, Salaš Katai celebra el patrimonio culinario compartido entre serbios y húngaros en la Voivodina central. La finca cuenta con panadería de hornos de barro a leña, corrales de animales y un comedor rústico donde se sirven gulash, pörkölt, mermeladas caseras, pogácsa recién horneada y aguardientes de ciruela y albaricoque de su propia huerta.",
    "location": "Mali Iđoš"
  },
  "160": {
    "title": "Aldea Etnográfica Srna (Stara Planina)",
    "shortDescription": "Un sereno refugio de montaña al pie de Stara Planina dedicado a la gastronomía serrana del este de Serbia, quesos de Pirot y hierbas silvestres.",
    "longDescription": "Enclavada en el tranquilo pueblo de Inovo cerca de Knjaževac, al pie de Stara Planina, Etno Selo Srna está construida en piedra serrana y madera. Su taberna ofrece joyas culinarias del este de Serbia —cordero de Stara Planina bajo campana, peglana kobasica (salchicha prensada), queso curado de montaña, belmuž y licores de frutos del bosque— rodeada de aire puro y arroyos trucheros.",
    "location": "Inovo, Knjaževac / Stara Planina"
  },
  "161": {
    "title": "Finca Etnográfica Babina Reka (Lazarevac)",
    "shortDescription": "Un remanso sereno entre arroyos, puentes de piedra y robledales en el borde de Šumadija, con cocina rural pausada y un entorno artístico.",
    "longDescription": "Situada en la apacible campiña cercana a Lazarevac, a unos 60 km al sur de Belgrado, Babina Reka («El Río de la Abuela») es una finca apartada con casas de piedra, puentes de madera, estanques y jardines de esculturas creados por artistas locales. Su restaurante sirve especialidades lentas de Šumadija: asados, pasteles de queso caseros, leche agria, trucha a la brasa y aguardiente de membrillo.",
    "location": "Trbušnica, Lazarevac"
  },
  "162": {
    "title": "Aldea Etnográfica Vrdnička Kula (Fruška Gora)",
    "shortDescription": "Un refinado complejo rural en colina entre pinares bajo la torre medieval de Vrdnik, con cuidada cocina de Srem y vinos de la región.",
    "longDescription": "Dentro del Parque Nacional Fruška Gora, justo bajo la histórica torre medieval de Vrdnik, Etno Selo Vrdnička Kula une la arquitectura tradicional de Srem con el confort contemporáneo. Construido en madera y piedra, su restaurante panorámico propone versiones cuidadas de los clásicos de Srem y Voivodina: estofado lento de caza, paletilla asada, quesos artesanales y vinos Bermet.",
    "location": "Vrdnik, Fruška Gora"
  },
  "163": {
    "title": "Zornića Kuća (Baćevac, Barajevo)",
    "shortDescription": "Una finca ecológica de Šumadija a solo 35 km de Belgrado, con horno de leña, cocina del campo a la mesa y vistas abiertas sobre suaves colinas.",
    "longDescription": "En Baćevac, cerca de Barajevo, Zornića Kuća es una reconocida finca rural que combina la arquitectura en madera de Šumadija con agricultura ecológica moderna. Dispone de horno de leña al aire libre, cuadras de equitación, museo etnográfico y restaurante exterior donde se disfrutan proja casera, kajmak, ternera bajo campana, duvan čvarci y rakija propia con amplias vistas sobre Šumadija.",
    "location": "Baćevac, Barajevo"
  },
  "164": {
    "title": "Hacienda Rural Gostoljublje (Mionica / Maljen)",
    "shortDescription": "Una tradicional casa de campo del oeste de Serbia en las faldas del monte Maljen, célebre por su kačamak en olla de barro, kajmak casero, ciruelos y hospitalidad serrana.",
    "longDescription": "Situada en el pueblo de Mionica, cerca de Kosjerić y del monte Maljen, Gostoljublje («Hospitalidad») es una cuidada finca gestionada por la familia Vujić. Entre ciruelos y praderas, los huéspedes se reúnen en tradicionales vajats de madera para saborear desayunos ecológicos de montaña: kajmak recién batido, gibanica caliente, kačamak con leche agria, cordero bajo campana y šljivovica artesanal.",
    "location": "Mionica / Kosjerić, Maljen"
  },
  "F1-01": {
    "title": "Ascenso a la cumbre piramidal de Rtanj (Šiljak)",
    "shortDescription": "Asciende al icónico pico piramidal calizo de Šiljak en el monte Rtanj, con panorámicas de 360 grados sobre el este de Serbia, flora medicinal singular y leyendas locales.",
    "longDescription": "El monte Rtanj es célebre por su silueta piramidal casi simétrica, el pico Šiljak (1.565 m). El sendero sur asciende por densos hayedos hasta salir a crestas calizas abiertas. En la cima esperan vistas panorámicas de la región de Timok, hierbas silvestres como el famoso té de Rtanj (Satureja montana) y las ruinas históricas de la capilla de San Jorge.",
    "location": "Boljevac / Rtanj"
  },
  "F1-02": {
    "title": "Cresta de alta montaña al pico Midžor",
    "shortDescription": "Camina hasta el pico más alto de Serbia central por la serena cresta fronteriza de Stara Planina, entre extensas praderas subalpinas y horizontes abiertos.",
    "longDescription": "El Midžor (2.169 m) corona la cordillera de Stara Planina en la frontera serbio-búlgara. Desde la zona del refugio de Babin Zub, el sendero recorre una cresta ancha y ondulada que permite disfrutar de la alta montaña sin tramos técnicos, bordeando manantiales estacionales y praderas luminosas.",
    "location": "Stara Planina / Knjaževac"
  },
  "F1-03": {
    "title": "Travesía por la cresta de Suva Planina y pico Trem",
    "shortDescription": "Recorre la dramática y afilada cresta caliza de Suva Planina hasta el pico Trem (1.810 m) para descubrir el paisaje alpino más impresionante del sureste de Serbia.",
    "longDescription": "Suva Planina («Montaña Seca») destaca por su cresta kárstica en herradura y sus paredes verticales de caliza. Desde Bojanine Vode, cerca de Niška Banja, el ascenso vía Devojački Grob pone a prueba la resistencia antes de coronar Trem con vistas vertiginosas sobre el valle de Zaplanje.",
    "location": "Niška Banja / Suva Planina"
  },
  "F1-04": {
    "title": "Circuito de praderas alpinas de Rajac",
    "shortDescription": "Disfruta de caminatas accesibles en altura entre praderas onduladas, bosques de coníferas y miradores del monte Rajac, a solo dos horas de Belgrado.",
    "longDescription": "Parte del macizo de Suvobor, Rajac es un refugio amable para el senderismo suave. Su ruta circular conecta refugios de montaña, monumentos conmemorativos de la Primera Guerra Mundial y lomas verdes con vistas a Šumadija, ideal para excursiones de un día, familias y cocina tradicional serrana.",
    "location": "Ljig / Suvobor"
  },
  "F1-05": {
    "title": "Sendero Veliki Štrbac sobre la garganta del Danubio",
    "shortDescription": "Asciende por el Parque Nacional Đerdap hasta el pico Veliki Štrbac (768 m) y contempla desde lo alto el tramo más estrecho e imponente de la garganta del Danubio.",
    "longDescription": "Dominando las Puertas de Hierro (garganta de Kazan), el sendero hacia Veliki Štrbac sube por densas reservas de robles y carpes pasando junto a la estación forestal de Ploče. Desde los riscos de la cumbre se contempla el Danubio casi 800 metros más abajo, donde sus aguas turquesas se estrechan a menos de 150 metros.",
    "location": "Parque Nacional Đerdap / Donji Milanovac"
  },
  "F1-06": {
    "title": "Sendero de la cresta de los caballos salvajes en Stolovi",
    "shortDescription": "Recorre la panorámica cresta del monte Stolovi sobre el valle del río Ibar, donde manadas de caballos en libertad pastan en extensas praderas de altura.",
    "longDescription": "El monte Stolovi, cerca de Kraljevo, es famoso por su cresta Kamarište (1.375 m) y por las manadas de caballos semisalvajes que recorren libremente sus laderas abiertas. Desde Brezna, el camino serpentea por praderas alpinas con vistas hacia la fortaleza medieval de Maglič y la garganta del Ibar.",
    "location": "Kraljevo / Monte Stolovi"
  },
  "F1-07": {
    "title": "Ruta de las dos cumbres de Divčibare",
    "shortDescription": "Una caminata serrana suave y familiar en la meseta de Maljen que enlaza las cumbres arboladas y miradores abiertos de Crni Vrh y Golubac.",
    "longDescription": "En las tierras altas de Valjevo, Divčibare ofrece senderismo agradable durante todo el año. Esta ruta une los dos picos principales —Crni Vrh (1.096 m) y Golubac (1.050 m)— atravesando pinares, praderas de turbera y crestas tranquilas con vistas al oeste de Serbia.",
    "location": "Divčibare / Maljen"
  },
  "F1-08": {
    "title": "Meseta de Beljanica y sendero de la cascada",
    "shortDescription": "Vive un ascenso activo desde el verde valle kárstico de la cascada de Lisine hasta la solitaria altiplanicie caliza del monte Beljanica (1.339 m).",
    "longDescription": "Muy distinta de un simple paseo por el valle, esta ruta de montaña parte del manantial kárstico de Veliki Buk y asciende con constancia a través de hayedos hasta la cresta caliza de Beljanica, abriéndose a praderas de altura, dolinas y amplias panorámicas del este de Serbia.",
    "location": "Despotovac / Beljanica"
  },
  "F1-09": {
    "title": "Cresta Nebeske Stolice y sendero de Metođe en Kopaonik",
    "shortDescription": "Descubre Kopaonik más allá de las pistas de esquí en una ruta de altura que une crestas panorámicas, las antiguas ruinas del santuario de Nebeske Stolice y la reserva natural de Metođe.",
    "longDescription": "Lejos de las infraestructuras invernales, el Parque Nacional Kopaonik revela ecosistemas subalpinos intactos. El recorrido atraviesa la cresta de Nebeske Stolice («Tronos Celestiales»), con amplias vistas de montaña, antes de descender hacia las aguas protegidas y el bosque sereno del manantial de Metođe.",
    "location": "Parque Nacional Kopaonik"
  },
  "F1-10": {
    "title": "Travesía de las tres cumbres de Povlen",
    "shortDescription": "Explora las cumbres tranquilas de Mali, Srednji y Veliki Povlen entre hayedos centenarios y pastos de altura en el corazón de las montañas de Valjevo.",
    "longDescription": "Povlen conforma el macizo más elevado de las montañas de Valjevo (Mali Povlen, 1.347 m). El sendero enlaza sus tres cumbres principales a través de bosques caducifolios umbríos, afloramientos calizos y praderas solitarias alejadas del turismo masivo.",
    "location": "Montañas de Valjevo / Povlen"
  },
  "G-05": {
    "title": "Artesanía tradicional del opanak en cuero de Šumadija",
    "shortDescription": "Observa a los maestros opančari trenzar a mano el calzado tradicional serbio de cuero con su característica puntera curva (kljun) usando tiras curtidas al vegetal.",
    "longDescription": "El opanak es el calzado tradicional más emblemático de Serbia, elaborado mediante minuciosas técnicas de trenzado manual. En los talleres de Šumadija, los maestros cortan piel curtida al vegetal en finas tiras, tejen la estructura y moldean la puntera curvada (kljun) propia de la región. Las demostraciones muestran herramientas centenarias, preparación del cuero y tradición folclórica.",
    "location": "Kragujevac / Šumadija"
  },
  "G-06": {
    "title": "Molinos fluviales activos de Gradac y Mionica",
    "shortDescription": "Visita centenarios molinos de madera impulsados por ríos kársticos cristalinos y observa cómo las pesadas piedras muelen el maíz en harina fresca.",
    "longDescription": "A lo largo de las aguas puras del río Gradac y los afluentes del Kolubara, históricos molinos de madera mantienen viva una tradición milenaria. Impulsados por compuertas que mueven ruedas horizontales, pesados molinos de piedra muelen lentamente maíz, trigo sarraceno y trigo local en harina integral aromática. Los visitantes pueden observar el trabajo del molinero, admirar la carpintería rústica y llevarse harina recién molida.",
    "location": "Valjevo / Río Gradac"
  },
  "G-08": {
    "title": "Talleres de tonelería en roble y acacia de Srem",
    "shortDescription": "Entra en las tonelerías tradicionales de Srem para ver a los maestros pinteri moldear duelas curadas de roble y acacia al fuego vivo para barricas de vino y rakija.",
    "longDescription": "La rica cultura vinícola y de rakija de Srem depende del oficio de los maestros toneleros (pinteri). A partir de madera local de roble y acacia secada al aire, labran duelas curvas, las calientan sobre fuego abierto para domarlas sin que se agrieten y ajustan aros de hierro forjado. Los visitantes presencian el cepillado, el tostado al fuego y el montaje tradicional.",
    "location": "Sremska Mitrovica / Fruška Gora"
  },
  "G-09": {
    "title": "Talla artesanal de frula y gajde en Svrljig",
    "shortDescription": "Descubre en el sureste de Serbia cómo se tallan, afinan y prueban a mano las flautas tradicionales de madera (frula) y las gaitas de Svrljig (gajde).",
    "longDescription": "La comarca de Svrljig es legendaria por su música popular y sus maestros constructores de instrumentos de viento. Seleccionando madera curada de ciruelo, arce y boj, los artesanos perforan el tubo, tallan los orificios y afinan manualmente cada nota. Las visitas muestran la talla de la frula, el ensamblaje de la gaita tradicional y una breve demostración acústica.",
    "location": "Svrljig / Este de Serbia"
  },
  "G-10": {
    "title": "Granjas queseras artesanales de la meseta de Pešter",
    "shortDescription": "Visita hogares pastoriles de alta montaña en la meseta de Pešter para degustar el célebre queso blanco de Sjenica madurado en tinajas de madera.",
    "longDescription": "En lo alto de la ventosa meseta de Pešter, ovejas y vacas pastan en extensas praderas alpinas que dan origen a la leche del renombrado queso de Sjenica. Las familias ganaderas conservan métodos centenarios de cuajado y maduración en salmuera dentro de tinas tradicionales de madera, ofreciendo hospitalidad serrana, visitas a sus despensas y degustaciones artesanales.",
    "location": "Sjenica / Meseta de Pešter"
  },
  "PKG-006": {
    "title": "Tejido de kilims de Pirot y naturaleza de Stara Planina",
    "shortDescription": "Descubre la tradición centenaria del tejido manual de kilims de Pirot, reconocida por la UNESCO, bajo las imponentes cumbres, cascadas y aldeas de piedra de Stara Planina.",
    "longDescription": "Pirot es la capital serbia de la alfombra tejida a mano, célebre por sus kilims planos elaborados en telares verticales con densa lana local y tintes naturales transmitidos durante siglos. Sus motivos geométricos y símbolos reflejan influencias balcánicas y otomanas. Sobre la ciudad se alza Stara Planina con praderas salvajes, gargantas de roca rojiza y cascadas cristalinas, creando un encuentro genuino con el arte popular vivo y la cultura de montaña.",
    "location": "Pirot y Stara Planina"
  },
  "PKG-007": {
    "title": "Felix Romuliana y las bodegas de piedra de Negotin",
    "shortDescription": "Sumérgete en el esplendor imperial tardorromano de Felix Romuliana, Patrimonio de la UNESCO, junto a una cata de vinos en las históricas bodegas de piedra de Rajac y Rogljevo.",
    "longDescription": "Felix Romuliana (Gamzigrad) es el magnífico palacio imperial construido por el emperador Galerio entre los siglos III y IV, con torres defensivas monumentales, mosaicos detallados y templos. A poca distancia hacia el este, el valle de Negotin cautiva con sus singulares aldeas vinícolas de piedra («pimnice») en Rajac y Rogljevo, levantadas en los siglos XVIII y XIX exclusivamente para elaborar y criar vinos de uvas autóctonas como Prokupac y Tamjanika.",
    "location": "Zaječar y Valle de Negotin"
  },
  "PKG-008": {
    "title": "Santuario del monte Tara y Cañón del Drina",
    "shortDescription": "Rodéate de pinares centenarios, miradores vertiginosos sobre el esmeralda río Drina y la endémica pícea de Pančić en el corazón salvaje del oeste de Serbia.",
    "longDescription": "El Parque Nacional Tara es el santuario natural más puro del oeste serbio, célebre por sus bosques densos de pinos y hayas, cañones calizos y la rara pícea de Pančić (Omorika), un fósil viviente. Miradores como Banjska Stena regalan panorámicas sobrecogedoras sobre los meandros turquesas del cañón del Drina, ideales para combinar con paseos por el bosque, bicicleta eléctrica, vistas desde kayak y cocina serrana tradicional.",
    "location": "Parque Nacional Tara y Bajina Bašta"
  },
  "PKG-016": {
    "title": "Herencia imperial de Niš y memoria histórica",
    "shortDescription": "Recorre la historia desde la ciudad natal del emperador Constantino en la villa de Mediana, pasando por la puerta otomana de Stambol, hasta la conmovedora Torre de las Calaveras (Ćele Kula).",
    "longDescription": "Niš se alza desde la Antigüedad en la encrucijada de los Balcanes. Mediana, residencia veraniega del emperador Constantino el Grande, conserva más de 1.000 m² de mosaicos y termas romanas. Al otro lado del río Nišava, la Fortaleza de Niš del siglo XVIII guarda la puerta de Stambol y el hamam. El recorrido culmina en Ćele Kula (Torre de las Calaveras), monumento de 1809 tras la batalla de Čegar, unido a la gastronomía sureña del callejón Kazandžijsko Sokače.",
    "location": "Niš y Mediana"
  },
  "PKG-017": {
    "title": "Đavolja Varoš y santuario mineral de Prolom",
    "shortDescription": "Descubre cerca de 200 sorprendentes pilares de tierra coronados por bloques de piedra en la Ciudad del Diablo, junto con el descanso termal de Prolom Banja.",
    "longDescription": "En las montañas Radan del sur de Serbia, Đavolja Varoš («La Ciudad del Diablo») es un extraordinario monumento natural formado por unas 200 chimeneas de hadas coronadas por sombreros de piedra, moldeadas durante siglos por erosión y aguas minerales ácidas. Muy cerca, Prolom Banja ofrece aguas termales altamente alcalinas rodeadas de robledales serenos, uniendo maravilla geológica y bienestar.",
    "location": "Kuršumlija y Monte Radan"
  },
  "PKG-018": {
    "title": "Palacio subterráneo de Resava y cascada kárstica de Lisine",
    "shortDescription": "Desciende a las salas subterráneas de 80 millones de años de la cueva de Resava antes de almorzar junto al rugiente salto de agua Veliki Buk en Lisine.",
    "longDescription": "La cueva de Resava es uno de los tesoros espeleológicos más antiguos y espectaculares de Serbia, tallado a lo largo de 80 millones de años en estalactitas, estalagmitas y cortinas minerales multicolores. Cerca, en las laderas de Beljanica, brota Lisine (Veliki Buk), una cascada kárstica que cae sobre toba calcárea en una poza cristalina, rodeada de restaurantes sombreados de trucha fresca y cocina tradicional.",
    "location": "Despotovac y Beljanica"
  },
  "PKG-024": {
    "title": "Manantiales minerales y bienestar termal en Vrnjačka Banja",
    "shortDescription": "Pasea por jardines señoriales de aire centroeuropeo, cruza el histórico Puente del Amor y disfruta de los manantiales minerales en la villa termal real de Serbia.",
    "longDescription": "Celebrada desde la época romana como Aquae Orcinae y frecuentada por la realeza serbia en el siglo XIX, Vrnjačka Banja es el gran santuario termal del país. Su paseo enlaza villas de fin de siglo, parques frondosos y siete manantiales minerales; el Puente del Amor (Most ljubavi) evoca una de las historias de candados de amor más antiguas, nacida en la Primera Guerra Mundial. Junto a la cocina de trucha al pie del monte Goč y modernas terapias termales, brinda una jornada de plena renovación.",
    "location": "Vrnjačka Banja y Goč"
  },
  "PKG-028": {
    "title": "Talleres de arte naíf en Kovačica y artesanía del Banato",
    "shortDescription": "Explora los vibrantes talleres de los maestros eslovacos del arte naíf en Kovačica, contempla su pintura de caballete y descubre la tejeduría y cerámica tradicionales del Banato.",
    "longDescription": "Kovačica es un fenómeno cultural único donde la comunidad eslovaca impulsa desde los años cuarenta una célebre escuela de arte naíf. Más allá de la Galería de Arte Naíf, esta experiencia abre las puertas de talleres familiares activos —como el legado artístico de Zuzana Halupová—, lutherías locales de violines y telares tradicionales del Banato, complementados con gastronomía panónica en fincas rurales.",
    "location": "Kovačica y Padina, Banat"
  }
}
$payload_4c_3$::jsonb;
  v_target_ids CONSTANT TEXT[] := ARRAY['103','109','113','117','125','126','129','136','143','144','147','149','150','151','152','153','154','155','156','157','158','159','160','161','162','163','164','F1-01','F1-02','F1-03','F1-04','F1-05','F1-06','F1-07','F1-08','F1-09','F1-10','G-05','G-06','G-08','G-09','G-10','PKG-006','PKG-007','PKG-008','PKG-016','PKG-017','PKG-018','PKG-024','PKG-028']::TEXT[];
  v_null_country_ids TEXT[];
  v_missing_ids TEXT[];
  v_rec RECORD;
  v_row_tr_was_null BOOLEAN;
  v_orig_tr JSONB;
  v_new_tr JSONB;
  v_locale_existed BOOLEAN;
  v_orig_lang JSONB;
  v_lang JSONB;
  v_field TEXT;
  v_new_val TEXT;
  v_field_existed BOOLEAN;
  v_existing_type TEXT;
  v_should_write BOOLEAN;
  v_prev_val JSONB;
  v_rows_updated INTEGER := 0;
  v_fields_written INTEGER := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(2026121508);

  SELECT ARRAY_AGG(r.source_id ORDER BY r.source_id) INTO v_null_country_ids
  FROM public.recommendations r
  WHERE r.source_id = ANY(v_target_ids) AND (r.country_code IS NULL OR BTRIM(r.country_code) = '');
  IF COALESCE(array_length(v_null_country_ids, 1), 0) > 0 THEN
    RAISE EXCEPTION 'WAVE 4 BATCH % ABORTED: NULL/blank country_code on: %', v_batch_id, v_null_country_ids;
  END IF;

  SELECT ARRAY_AGG(tid ORDER BY tid) INTO v_missing_ids
  FROM unnest(v_target_ids) AS tid
  WHERE NOT EXISTS (
    SELECT 1 FROM public.recommendations r
    WHERE UPPER(BTRIM(r.country_code)) = 'RS' AND r.is_published = TRUE AND r.source_id = tid
  );
  IF COALESCE(array_length(v_missing_ids, 1), 0) > 0 THEN
    RAISE EXCEPTION 'WAVE 4 BATCH % ABORTED: Missing published RS rows: %', v_batch_id, v_missing_ids;
  END IF;

  FOR v_rec IN
    SELECT id, source_id, translations
    FROM public.recommendations
    WHERE UPPER(BTRIM(country_code)) = 'RS' AND is_published = TRUE AND source_id = ANY(v_target_ids)
    ORDER BY source_id
    FOR UPDATE
  LOOP
    v_row_tr_was_null := (v_rec.translations IS NULL);
    IF NOT v_row_tr_was_null AND jsonb_typeof(v_rec.translations) <> 'object' THEN
      RAISE EXCEPTION 'WAVE 4 BATCH % ABORTED: Non-object translations on %', v_batch_id, v_rec.source_id;
    END IF;

    v_orig_tr := COALESCE(v_rec.translations, '{}'::jsonb);
    v_new_tr := v_orig_tr;
    v_locale_existed := (v_orig_tr ? v_locale);
    IF v_locale_existed AND jsonb_typeof(v_orig_tr -> v_locale) <> 'object' THEN
      RAISE EXCEPTION 'WAVE 4 BATCH % ABORTED: Non-object translations->% on %', v_batch_id, v_locale, v_rec.source_id;
    END IF;

    v_orig_lang := CASE WHEN v_locale_existed THEN v_orig_tr -> v_locale ELSE '{}'::jsonb END;
    v_lang := v_orig_lang;

    FOREACH v_field IN ARRAY ARRAY['title', 'shortDescription', 'longDescription', 'location']
    LOOP
      v_new_val := (v_payload -> v_rec.source_id) ->> v_field;
      IF BTRIM(COALESCE(v_new_val, '')) = '' THEN CONTINUE; END IF;

      v_field_existed := (v_orig_lang ? v_field);
      v_should_write := FALSE;
      v_prev_val := NULL;

      IF NOT v_field_existed THEN
        v_should_write := TRUE;
      ELSE
        v_existing_type := jsonb_typeof(v_orig_lang -> v_field);
        IF v_existing_type = 'null' THEN
          v_should_write := TRUE;
          v_prev_val := 'null'::jsonb;
        ELSIF v_existing_type = 'string' THEN
          IF BTRIM(v_orig_lang ->> v_field) = '' THEN
            v_should_write := TRUE;
            v_prev_val := v_orig_lang -> v_field;
          END IF;
        ELSE
          RAISE EXCEPTION 'WAVE 4 BATCH % ABORTED: Non-string leaf on % (%->% = %)', v_batch_id, v_rec.source_id, v_locale, v_field, v_existing_type;
        END IF;
      END IF;

      IF v_should_write THEN
        v_lang := jsonb_set(v_lang, ARRAY[v_field], to_jsonb(v_new_val), TRUE);
        INSERT INTO public.translation_backfill_wave4_backup_20261215 (
          batch_id, target_table, target_row_id, country_code, locale, target_storage,
          field_path, operation_kind, row_translations_was_null, locale_existed_before,
          field_existed_before, previous_value, promoted_value
        ) VALUES (
          v_batch_id, 'recommendations', v_rec.source_id, 'RS', v_locale, 'jsonb',
          v_field, 'missing_fill', v_row_tr_was_null, v_locale_existed,
          v_field_existed, v_prev_val, v_new_val
        ) ON CONFLICT DO NOTHING;
        v_fields_written := v_fields_written + 1;
      END IF;
    END LOOP;

    IF v_lang IS DISTINCT FROM v_orig_lang THEN
      v_new_tr := jsonb_set(v_new_tr, ARRAY[v_locale], v_lang, TRUE);
      UPDATE public.recommendations
      SET translations = v_new_tr
      WHERE id = v_rec.id AND UPPER(BTRIM(country_code)) = 'RS' AND is_published = TRUE;
      v_rows_updated := v_rows_updated + 1;
    END IF;
  END LOOP;

  RAISE NOTICE 'IDEMO Wave 4 Batch % (%) complete: rows_updated=%, fields_written=%', v_batch_id, v_locale, v_rows_updated, v_fields_written;
END;
$wave4_4c_3_forward$;

COMMIT;
