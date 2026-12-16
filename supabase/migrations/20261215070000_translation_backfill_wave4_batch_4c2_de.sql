-- =============================================================================
-- IDEMO — TRANSLATION BACKFILL WAVE 4, BATCH 4C-2: GERMAN (DE) COMPLETION — 50 RS RECOMMENDATIONS
-- Migration: 20261215070000_translation_backfill_wave4_batch_4c2_de.sql
--
-- Scope: 50 published explicit-RS recommendations × 4 core fields (200 fields), locale 'de'.
-- Safeguards:
--   - Atomic (BEGIN ... COMMIT), pg_advisory_xact_lock(2026121507).
--   - Reuses shared private RLS-locked provenance table:
--       public.translation_backfill_wave4_backup_20261215 (batch_id = '4C-2').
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

DO $wave4_4c_2_forward$
DECLARE
  v_batch_id CONSTANT TEXT := '4C-2';
  v_locale CONSTANT TEXT := 'de';
  v_payload CONSTANT JSONB := $payload_4c_2$
{
  "103": {
    "title": "Der wilde Karst Ostserbiens (Lazarev-Canyon & Zlot-Höhlen)",
    "shortDescription": "Erkunden Sie den Lazarev-Canyon, die tiefste und längste Schlucht Ostserbiens, gemeinsam mit den eindrucksvollen Höhlen von Zlot – ein urwüchsiger Karst voller Aussichtspunkte, Artenvielfalt und prähistorischer Grotten.",
    "longDescription": "Der Lazarev-Canyon ist eine dramatische Kalksteinschlucht am Ostrand des Kučaj-Gebirges. Als tiefster Canyon Ostserbiens bewahren seine steilen Felswände eine seltene tertiäre Flora und Fauna. In Verbindung mit den Zlot-Höhlen – allen voran der Lazareva Pećina mit ihren urzeitlichen Hominidenfunden, fossilen Höhlenbärenknochen und unberührten Tropfsteinhallen – eröffnet sich eine eindrucksvolle Reise in das wilde Karstherz Serbiens.",
    "location": "Bei Bor"
  },
  "109": {
    "title": "Zwischen zwei Bergen (Aktiver Tag in der Ovčar-Kablar-Schlucht)",
    "shortDescription": "Ein intensiver Naturtag in der Schlucht des „Serbischen Berges Athos“, der Wanderungen über dramatische Flussmäander mit verborgenen Waldklöstern verbindet.",
    "longDescription": "Die Westliche Morava hat die Ovčar-Kablar-Schlucht tief zwischen den Gipfeln von Ovčar und Kablar eingegraben. Berühmt für zehn mittelalterliche Klöster, die in osmanischer Zeit in den Felsen Schutz fanden, vereint die Region unberührte Landschaft mit tiefer spiritueller Tradition. Die aktive Route führt über gewundene Pfade, vorbei an Mineralquellen und historischer Steinarchitektur.",
    "location": "Bei Čačak"
  },
  "113": {
    "title": "Ein Morgen unter Vögeln (Carska Bara)",
    "shortDescription": "Ein herausragendes Feuchtgebiet in der Vojvodina mit Hunderten seltener Zugvogelarten – erleben Sie stille Bootsfahrten und Naturfotografie inmitten von Seerosenfeldern.",
    "longDescription": "Carska Bara („Der Kaiserliche Teich“) ist ein außergewöhnliches Sumpf- und Auenökosystem nahe dem Fluss Begej. Als Heimat von über 250 Vogelarten, darunter seltene Reiher und Kormorane, zählt es zu den international geschützten Ramsar-Feuchtgebieten. Leise Bootsfahrten gleiten durch schattige Weidengalerien und schenken einen ruhigen Morgen voller Vogelbeobachtung, sanftem Licht und tiefer Stille.",
    "location": "Bei Zrenjanin"
  },
  "117": {
    "title": "Entdeckungswochenende in Ostserbien",
    "shortDescription": "Eine kuratierte Naturrundreise durch die dichten Wälder, Kalksteinfelsen und rauschenden Karstquellen Ostserbiens.",
    "longDescription": "Diese abwechslungsreiche Rundfahrt verbindet einige der eindrucksvollsten Naturwunder Ostserbiens, darunter die Krupaj-Quelle, die Ždrelo-Schlucht und den mächtigen Wasserfall Veliki Buk. Unterwegs begegnen Reisende alten walachischen Traditionen, faszinierender Karstgeologie und rustikalen Bergschenken mit regionalem Homolje-Honig und Schafskäse.",
    "location": "Ostserbien"
  },
  "125": {
    "title": "Königliches Serbien an einem halben Tag (Oplenac & Königliche Kellerei)",
    "shortDescription": "Besuchen Sie das strahlend weiße Marmormausoleum der Dynastie Karađorđević in Topola mit einer der weltweit bedeutendsten Mosaiksammlungen.",
    "longDescription": "Hoch auf dem Hügel Oplenac erhebt sich die St.-Georgs-Kirche mit der Grablege der serbischen und jugoslawischen Königsfamilie. Ihr Innenraum beeindruckt mit rund 40 Millionen Mosaiksteinchen in 15.000 Farbnuancen, die Fresken der bedeutendsten mittelalterlichen Klöster Serbiens wiedergeben. Ergänzt wird der Besuch durch die 1930 gegründete Königliche Kellerei inmitten der sonnigen Hänge der Šumadija.",
    "location": "Topola"
  },
  "126": {
    "title": "Niš durch seine Menschen",
    "shortDescription": "Eine erzählerische Kulturroute durch die vielschichtige Geschichte der größten Stadt Südserbiens – vom römischen Kaisererbe bis zur jüngeren Vergangenheit.",
    "longDescription": "Dieser kuratierte Stadtrundgang erschließt das historische Gedächtnis von Niš. Zu den Höhepunkten zählen Mediana, die prachtvolle Sommerresidenz Kaiser Konstantins des Großen, der bewegende Schädelturm (Ćele Kula) aus dem Jahr 1809 sowie die historische Festung von Niš – ein ausgewogenes Bild aus Geschichte, persönlicher Erinnerung und südserbischer Gastfreundschaft.",
    "location": "Niš"
  },
  "129": {
    "title": "Serbien abseits der Ströme",
    "shortDescription": "Eine sorgfältig kuratierte Mittelalterroute zu weniger bekannten, abgeschiedenen Festungen und bedeutenden Kunstschätzen.",
    "longDescription": "Für Reisende auf der Suche nach stiller Authentizität führt diese Route zu architektonischen und historischen Juwelen abseits der Hauptpfade. Dazu zählen die Felsenruinen von Soko Grad sowie das Kloster Mileševa mit dem weltberühmten Fresko des „Weißen Engels“. In abgeschiedenen Tälern begegnen Besucher tiefer Ruhe und unverfälschter serbischer Geschichte.",
    "location": "Zentral- & Südserbien"
  },
  "136": {
    "title": "Autochthone Rebsorten der Fruška Gora (Boutique-Weinreise)",
    "shortDescription": "Eine kuratierte Genuss- und Verkostungstour zu familiengeführten Boutique-Weingütern, die sich heimischen Rebsorten wie Grašac und Sila widmen.",
    "longDescription": "Fernab großer Kellereien öffnet diese Tour die privaten Verkostungstische kleiner Winzerfamilien an den Hängen der Fruška Gora. Entdecken Sie die Renaissance des Grašac – einer traditionsreichen Weißweinsorte – sowie feine Cuvées aus dem einzigartigen Mikroklima der Donau, begleitet von hausgebackenem Brot, regionalen Spezialitäten und Spaziergängen im Abendlicht.",
    "location": "Hänge der Fruška Gora"
  },
  "143": {
    "title": "Belgrad mit den Augen eines Architekten (Design- & Moderne-Route)",
    "shortDescription": "Ein kuratierter Stadtrundgang durch Belgrads architektonische Entwicklung – von Jugendstildetails über brutalistische Wohnensembles bis zu zeitgenössischen Galerien.",
    "longDescription": "Abseits klassischer Sightseeing-Pfade erschließt dieser Rundgang Belgrads urbanes Gefüge über prägende Bauwerke. Die Route verbindet klassische Sezessionsfassaden im historischen Zentrum, die Nachkriegsmoderne großer Plätze sowie lebendige zeitgenössische Galerien, die Serbiens Architekturgeschichte greifbar machen.",
    "location": "Belgrad"
  },
  "144": {
    "title": "Subotica bei Nacht",
    "shortDescription": "Erleben Sie die beleuchteten Jugendstil-Meisterwerke Suboticas im sanften Abendlicht, abgerundet durch ein ruhiges, gepflegtes Abendessen.",
    "longDescription": "Nach Sonnenuntergang erstrahlen das prächtige Rathaus, die Synagoge und die Sezessionsfassaden von Subotica in warmem Architekturlicht. So entsteht ein ruhiger, fast filmischer Abendspaziergang, der am besten bei einem Glas regionalen Weins und einem entspannten Abendessen im eleganten Norden Serbiens ausklingt.",
    "location": "Subotica"
  },
  "147": {
    "title": "Südserbien im langsamen Takt (Prolom Banja & Regionalerlebnis)",
    "shortDescription": "Ein ruhiger Wellness-Rückzugsort, berühmt für sein stark alkalisches Prolom-Mineralwasser, verbunden mit entspannten Spaziergängen zwischen alten Vulkanfelsen.",
    "longDescription": "Eingebettet in die grünen Hügel des Radan-Gebirges liegt Prolom Banja im Süden Serbiens. Geschätzt für sein reines, mineralarmes Heilwasser bietet der friedliche Kurort Erholungsprogramme, Waldwege und malerische Steinkirchen. Verbunden mit einem Ausflug zu den Erdpyramiden von Đavolja Varoš entsteht eine harmonische Reise voller Ruhe und Natur.",
    "location": "Südserbien"
  },
  "149": {
    "title": "Museum für Zeitgenössische Kunst Belgrad",
    "shortDescription": "Belgrads führendes Haus für jugoslawische und serbische Kunst des 20. und 21. Jahrhunderts in einem gefeierten modernistischen Wahrzeichen von 1965 im Ušće-Park.",
    "longDescription": "Entworfen von Ivanka Raspopović und Ivan Antić und 1965 eröffnet, gilt das Museum für Zeitgenössische Kunst in Belgrad (MSUB) als Meisterwerk der jugoslawischen Moderne. Am Zusammenfluss von Save und Donau im Ušće-Park gelegen, bilden sechs miteinander verbundene kristalline Kuben lichtdurchflutete Ausstellungsräume. Über 8.000 Werke dokumentieren Avantgarde, Surrealismus und Konzeptkunst von 1900 bis heute.",
    "location": "Ušće-Park, Belgrad"
  },
  "150": {
    "title": "Residenz der Fürstin Ljubica",
    "shortDescription": "Eine authentische fürstliche Residenz des 19. Jahrhunderts im historischen Kosančićev Venac, die balkanisch-osmanische Baukunst mit mitteleuropäischer Wohnkultur verbindet.",
    "longDescription": "Zwischen 1829 und 1831 im Auftrag von Fürst Miloš Obrenović für seine Familie und Fürstin Ljubica erbaut, markiert dieses Palais einen Wendepunkt in der Belgrader Architekturgeschichte. Im Viertel Kosančićev Venac nahe der Kathedrale des Heiligen Erzengels Michael gelegen, vereint es traditionelle balkanisch-osmanische Elemente wie Divanhana und Erker mit klassizistischen Innenräumen. Heute zeigt das Belgrader Stadtmuseum dort originale Möbel des 19. Jahrhunderts, Biedermeier-Salons und historische Porträts.",
    "location": "Kosančićev Venac, Belgrad"
  },
  "151": {
    "title": "Nebojša-Turm",
    "shortDescription": "Ein monumentaler Artillerieturm des 15. Jahrhunderts am Fuß der Belgrader Festung, der das Donautor bewachte und heute multimedial an die Freiheitskämpfe auf dem Balkan erinnert.",
    "longDescription": "Um 1460 unter dem ungarischen König Matthias Corvinus errichtet, ist der Nebojša-Turm der am besten erhaltene mittelalterliche Geschützturm der Unterstadt der Belgrader Festung. Am Wassertor von Save und Donau gelegen, spielte das achteckige vierstöckige Bollwerk eine Schlüsselrolle bei der Verteidigung gegen osmanische Belagerungen. Später diente er den Osmanen als berüchtigtes Gefängnis, in dem 1798 der griechische Freiheitskämpfer Rigas Feraios hingerichtet wurde. Heute widmet sich eine moderne multimediale Ausstellung auf vier Ebenen der Donauverteidigung, der Kerkerzeit und den Unabhängigkeitskämpfen des 19. Jahrhunderts.",
    "location": "Unterstadt, Belgrader Festung"
  },
  "152": {
    "title": "Galerie der Matica Srpska",
    "shortDescription": "Die kulturelle Schatzkammer von Novi Sad mit drei Jahrhunderten serbischer bildender Kunst – von postbyzantinischen Ikonen bis zur Moderne des 20. Jahrhunderts.",
    "longDescription": "Die Matica Srpska wurde 1826 in Pest als älteste Kultur- und Wissenschaftsinstitution des serbischen Volkes gegründet; ihre Galerie entstand 1847 und zog 1864 nach Novi Sad um. In einem eleganten klassizistischen Bau am Trg Galerija bewahrt sie über 10.000 Werke vom 18. bis zum 20. Jahrhundert – darunter seltene postbyzantinische Ikonen, Biedermeier- und Romantik-Meisterwerke von Uroš Predić und Paja Jovanović sowie die frühe Moderne. Die Galerie überzeugt durch zugängliche Kuratierung, Taststationen und vielfältige Bildungsprogramme.",
    "location": "Trg Galerija, Novi Sad"
  },
  "153": {
    "title": "Bajrakli-Moschee",
    "shortDescription": "Die einzige erhaltene historische osmanische Moschee Belgrads, um 1575 im alten Viertel Dorćol erbaut, mit authentischer islamischer Steinarchitektur.",
    "longDescription": "Um 1575 während der osmanischen Herrschaft errichtet, ist die Bajrakli-Moschee die einzige bis heute genutzte historische Moschee von einst über zweihundert in Belgrad. In der Straße Gospodar Jevremova im historischen Dorćol gelegen, besticht der steinerne Einkuppelbau mit schlankem Minarett durch klassische osmanische Proportionen. Als „Fahnenmoschee“ bekannt, da hier einst das Flaggensignal für die Gebetszeiten der Stadt gehisst wurde, bleibt sie ein lebendiges Zeugnis der religiösen Vielfalt Belgrads.",
    "location": "Dorćol, Belgrad"
  },
  "154": {
    "title": "Archäologischer Saal des Nationalmuseums Niš",
    "shortDescription": "Eine kompakte archäologische Schatzkammer im Zentrum von Niš mit herausragenden römischen Kaiserfunden aus Naissus und Mediana.",
    "longDescription": "In der Straße Nikole Pašića 59 im Herzen von Niš gelegen, präsentiert der Archäologische Saal des Nationalmuseums Niš das reiche Erbe der Region vom Neolithikum bis ins Mittelalter. Herzstück der Sammlung sind erstklassige römische Funde aus dem antiken Naissus und der kaiserlichen Villa Mediana – darunter Marmorstatuen von Asklepios und Hygieia, römische Bronzehelme, Goldschmuck sowie Münzen und Inschriften aus der Zeit Konstantins. Ein unverzichtbarer Auftakt oder Abschluss für den Besuch von Mediana.",
    "location": "Zentrum von Niš"
  },
  "155": {
    "title": "Majkin Salaš (Palić / Subotica)",
    "shortDescription": "Ein klassisches Gehöft der Nord-Bačka nahe dem Palić-See mit langsam geschmorten Vojvodina-Spezialitäten, hausgemachter Rakija, Tamburica-Musik und weiten Obstgärten.",
    "longDescription": "Auf mehreren Hektar grüner Obstgärten und Felder nahe Palić bewahrt Majkin Salaš die authentische Lebensart traditioneller Bačka-Gehöfte. Aus Naturmaterialien, Lehmziegeln und Holzbalken erbaut, serviert das Gut regionale Klassiker wie Gulasch aus dem Tontopf, Fischsuppe (Riblja čorba), hausgebackenes Brot und Mohnstrudel – begleitet von eigenen Obstbränden und lebendiger Tamburica-Musik.",
    "location": "Palić / Subotica"
  },
  "156": {
    "title": "Perkov Salaš (Neradin, Fruška Gora)",
    "shortDescription": "Ein familiäres Ethno-Gehöft an den Südhängen der Fruška Gora, geschätzt für überlieferte Rezepte, hausgemachte Marmeladen und herzliche Srem-Gastfreundschaft.",
    "longDescription": "Im Dorf Neradin an der Fruška Gora liegt Perkov Salaš inmitten von Weinbergen und Pflaumenhainen. Von der Familie Šević geführt, bewahrt das traditionelle Srem-Gehöft hundertjährige Werkzeuge, handgewebte Textilien und offene Herdküchen, aus denen langsam geschmorter Srem-Eintopf, hausgebackenes Brot und regionale Würste gemeinsam mit Holundersaft und Bermet-Wein serviert werden.",
    "location": "Neradin, Fruška Gora"
  },
  "157": {
    "title": "Ethno-Komplex Sunčana Reka (Drina)",
    "shortDescription": "Ein idyllischer Rückzugsort direkt am Ufer der smaragdgrünen Drina mit fangfrischer Forelle, Lamm unter der Glocke und gastfreundlicher Podrinje-Küche.",
    "longDescription": "Direkt am Ufer der Drina zwischen Banja Koviljača und dem Berg Gučevo erstreckt sich Sunčana Reka, eine weitläufige Anlage aus Naturstein, Holz und Ziegel. Auf den hölzernen Flussterrassen genießen Gäste authentische Küche des Podrinje – frische Drina-Forelle, unter der gusseisernen Glocke (Sač) geschmortes Lamm, hausgemachte Proja und Kajmak.",
    "location": "Banja Koviljača / Drina"
  },
  "158": {
    "title": "Moravski Konaci (Velika Plana)",
    "shortDescription": "Ein restauriertes Holzdorf des 19. Jahrhunderts an einem See in Zentralserbien mit Šumadija-Braten, Hochzeitkraut und regionalen Weinen.",
    "longDescription": "Nahe Velika Plana im Tal der Großen Morava bildet Moravski Konaci ein liebevoll rekonstruiertes serbisches Dorf des 19. Jahrhunderts mit Holzhäusern, einer kleinen Holzkirche, Wassermühle und zentralem See. Im Seerestaurant werden Klassiker der Šumadija serviert – Spanferkel, Svadbarski kupus aus dem Tontopf, Kalbssuppe und frische Pogača mit Kajmak.",
    "location": "Velika Plana"
  },
  "159": {
    "title": "Salaš Katai (Mali Iđoš)",
    "shortDescription": "Ein lebendiges multikulturelles Ethno-Gehöft im Herzen der Bačka mit ungarischen und serbischen Festtagstraditionen, eigener Bäckerei und Pferdekutschen.",
    "longDescription": "In Mali Iđoš feiert Salaš Katai das gemeinsame serbisch-ungarische kulinarische Erbe der mittleren Vojvodina. Zum Gehöft gehören eine Bäckerei mit holzbefeuerten Lehmöfen, Tiergehege und ein rustikaler Speisesaal, in dem Gulasch, Pörkölt, hausgemachte Fruchtaufstriche, ofenwarme Pogatscha sowie Pflaumen- und Aprikosenbrände vom eigenen Gut serviert werden.",
    "location": "Mali Iđoš"
  },
  "160": {
    "title": "Ethno-Dorf Srna (Stara Planina)",
    "shortDescription": "Ein ruhiges Bergrefugium am Fuß der Stara Planina, gewidmet der ostserbischen Gebirgsküche, Pirot-Käsen und wilden Bergkräutern.",
    "longDescription": "Im unberührten Dorf Inovo nahe Knjaževac am Fuß der Stara Planina aus Bergstein und Holz erbaut, feiert das Ethno-Dorf Srna seltene kulinarische Schätze Ostserbiens: unter der Glocke geschmortes Stara-Planina-Lamm, gebügelte Wurst (Peglana kobasica), gereiften Bergkäse, Belmuž und Waldbeerliköre – begleitet von klarer Bergluft und plätschernden Forellenbächen.",
    "location": "Inovo, Knjaževac / Stara Planina"
  },
  "161": {
    "title": "Ethno-Gut Babina Reka (Lazarevac)",
    "shortDescription": "Eine ruhige Oase zwischen Bächen, Steinbrücken und Eichenwäldern am Rand der Šumadija mit langsamer Landküche und künstlerischer Atmosphäre.",
    "longDescription": "In der friedlichen Landschaft nahe Lazarevac rund 60 Kilometer südlich von Belgrad liegt Babina Reka („Großmutters Fluss“), ein abgeschiedenes Ethno-Gut mit Steinhäusern, Holzbrücken, Teichen und von lokalen Künstlern geschaffenen Skulpturengärten. Das Restaurant serviert Spezialitäten der Šumadija wie Braten, hausgemachte Käsepita, Sauermilch, gegrillte Forelle und Quittenbrand.",
    "location": "Trbušnica, Lazarevac"
  },
  "162": {
    "title": "Ethno-Dorf Vrdnička Kula (Fruška Gora)",
    "shortDescription": "Ein stilvolles Ethno-Resort in dichten Kiefernwäldern unterhalb des mittelalterlichen Turms von Vrdnik mit gehobener Srem-Küche und regionalen Weinen.",
    "longDescription": "Im Nationalpark Fruška Gora direkt unterhalb des mittelalterlichen Turms von Vrdnik verbindet das Ethno-Dorf Vrdnička Kula traditionelle Srem-Architektur mit gehobenem Landkomfort. Das aus Holz und Stein erbaute Panoramarestaurant interpretiert Klassiker aus Srem und Vojvodina verfeinert – darunter langsam geschmortes Wildragout, Schweineschulter, regionale Käse und Bermet-Weine.",
    "location": "Vrdnik, Fruška Gora"
  },
  "163": {
    "title": "Zornića Kuća (Baćevac, Barajevo)",
    "shortDescription": "Ein nachhaltiges Šumadija-Ethno-Gehöft nur 35 km von Belgrad entfernt, mit Holzofenbäckerei, regionalen Braten aus eigener Erzeugung und weitem Hügelpanorama.",
    "longDescription": "In Baćevac nahe Barajevo verbindet Zornića Kuća authentische Holzarchitektur der Šumadija mit moderner ökologischer Landwirtschaft. Das mehrfach ausgezeichnete Landgut umfasst einen offenen Holzbackofen, Reitställe, ein kleines Ethno-Museum und ein Freiluftrestaurant mit hausgemachter Proja, Kajmak, Kalbfleisch unter der Glocke, Duvan čvarci und eigener Rakija vor weiter Hügellandschaft.",
    "location": "Baćevac, Barajevo"
  },
  "164": {
    "title": "Landgehöft Gostoljublje (Mionica / Maljen)",
    "shortDescription": "Ein traditionelles westserbisches Gehöft am Fuß des Maljen-Gebirges, berühmt für Kačamak aus dem Tontopf, frischen Kajmak, Pflaumengärten und herzliche Bergdorfgastfreundschaft.",
    "longDescription": "Im Dorf Mionica nahe Kosjerić und dem Maljen-Gebirge liegt Gostoljublje („Gastfreundschaft“), ein gepflegtes Landgehöft der Familie Vujić. Umgeben von Pflaumenhainen und Weiden kommen Gäste in traditionellen Holzhäuschen (Vajati) zu herzhaften Bergfrühstücken zusammen – mit frisch geschlagenem Kajmak, warmer Gibanica, Kačamak mit Sauermilch, Lamm unter der Glocke und hausgebrannter Šljivovica.",
    "location": "Mionica / Kosjerić, Maljen"
  },
  "F1-01": {
    "title": "Aufstieg zur Pyramide des Rtanj (Šiljak)",
    "shortDescription": "Erklimmen Sie den markanten Kalkstein-Pyramidengipfel Šiljak am Berg Rtanj mit 360-Grad-Rundblick über Ostserbien, seltener Heilflora und regionaler Sagenwelt.",
    "longDescription": "Der Berg Rtanj ist berühmt für seinen nahezu symmetrischen Pyramidengipfel Šiljak (1.565 m). Der Südweg steigt durch dichte Buchenwälder hinauf auf offene Kalksteingrate. Oben erwarten Wanderer weite Ausblicke über das Timok-Gebiet, aromatische Wildkräuter wie der berühmte Rtanj-Tee (Satureja montana) sowie die historischen Ruinen der Gipfelkapelle des Heiligen Georg.",
    "location": "Boljevac / Rtanj"
  },
  "F1-02": {
    "title": "Hochgebirgsgrat zum Gipfel Midžor",
    "shortDescription": "Wandern Sie auf dem ruhigen Grenzgrat der Stara Planina zum höchsten Gipfel Zentralserbiens über weite subalpine Wiesen mit offenem Gebirgspanorama.",
    "longDescription": "Der Midžor (2.169 m) bildet den höchsten Gipfel der Stara Planina an der serbisch-bulgarischen Grenze. Vom Bereich der Berghütte Babin Zub folgt der Weg einem breiten, sanft geschwungenen Gebirgskamm. Ganz ohne technische Kletterpassagen bietet die Route ein zugängliches Hochgebirgserlebnis vorbei an saisonalen Quellen und weiten Bergwiesen.",
    "location": "Stara Planina / Knjaževac"
  },
  "F1-03": {
    "title": "Gratüberschreitung der Suva Planina & Gipfel Trem",
    "shortDescription": "Queren Sie den dramatischen, messerscharfen Kalksteinkamm der Suva Planina bis zum Gipfel Trem (1.810 m) – eines der eindrucksvollsten Gebirgspanoramen Südostserbiens.",
    "longDescription": "Die Suva Planina („Trockener Berg“) ist bekannt für ihren hufeisenförmigen Karstgrat und senkrecht abfallende Kalksteinwände. Ab Bojanine Vode nahe Niška Banja fordert der Aufstieg über Devojački Grob Ausdauer bis zum Hauptgipfel Trem und belohnt mit spektakulären Tiefblicken über das Zaplanje-Tal.",
    "location": "Niška Banja / Suva Planina"
  },
  "F1-04": {
    "title": "Bergwiesen-Rundweg am Rajac",
    "shortDescription": "Genießen Sie entspanntes Höhenwandern über sanfte Wiesen, Nadelgehölze und Aussichtspunkte am Berg Rajac, nur zwei Stunden von Belgrad entfernt.",
    "longDescription": "Der Rajac gehört zum Suvobor-Massiv und bietet eine besonders zugängliche Kulisse für genussvolles Wandern. Der Rundweg verbindet Berghütten, historische Denkmäler aus dem Ersten Weltkrieg und grüne Wiesengrate mit Blick über die Šumadija – ideal für Tagesausflüge, Familien und traditionelle Bergküche.",
    "location": "Ljig / Suvobor"
  },
  "F1-05": {
    "title": "Donauschlucht-Wanderweg Veliki Štrbac",
    "shortDescription": "Steigen Sie durch den Nationalpark Đerdap zum Gipfel Veliki Štrbac (768 m) auf und genießen Sie schwindelerregende Klippenblicke über die engste Stelle der Donau.",
    "longDescription": "Hoch über dem dramatischen Eisernen Tor (Kazan-Schlucht) steigt der Weg zum Veliki Štrbac durch geschützte Eichen- und Hainbuchenwälder vorbei an der Forststation Ploče. An den Gipfelfelsen blicken Wanderer fast 800 Meter tief hinab auf das türkisfarbene Wasser der Donau, die sich hier auf unter 150 Meter verengt.",
    "location": "Nationalpark Đerdap / Donji Milanovac"
  },
  "F1-06": {
    "title": "Wildpferde-Gratweg am Berg Stolovi",
    "shortDescription": "Wandern Sie über den aussichtsreichen Kamm des Stolovi-Gebirges oberhalb des Ibar-Tals, wo frei lebende Pferdeherden über weite Bergwiesen ziehen.",
    "longDescription": "Das Stolovi-Gebirge nahe Kraljevo ist berühmt für den Kamm Kamarište (1.375 m) und seine halbwilden Pferdeherden, die frei über die offenen Hänge streifen. Ab Brezna schlängelt sich der Weg durch saftige Bergwiesen mit weiten Ausblicken Richtung Burg Maglič und Ibar-Schlucht.",
    "location": "Kraljevo / Stolovi-Gebirge"
  },
  "F1-07": {
    "title": "Zwillingsgipfel-Wanderweg Divčibare",
    "shortDescription": "Eine sanfte, familienfreundliche Bergwanderung auf dem Maljen-Plateau, die die bewaldeten Gipfel und weiten Ausblicke von Crni Vrh und Golubac verbindet.",
    "longDescription": "Im Hochland von Valjevo bietet Divčibare ganzjährig angenehmes Bergwandern. Die Route verbindet die beiden markanten Gipfel Crni Vrh (1.096 m) und Golubac (1.050 m) durch duftende Kiefernwälder, Moorwiesen und ruhige Höhenzüge mit Blick über Westserbien.",
    "location": "Divčibare / Maljen"
  },
  "F1-08": {
    "title": "Beljanica-Hochplateau & Wasserfall-Kammweg",
    "shortDescription": "Erleben Sie einen aktiven Aufstieg aus dem üppigen Karst-Wasserfalltal von Lisine hinauf auf das stille Kalkstein-Hochplateau der Beljanica (1.339 m).",
    "longDescription": "Fernab kurzer Talbesuche beginnt diese Bergtour an der Karstquelle Veliki Buk und steigt stetig durch dichte Buchenwälder hinauf auf den Kalksteinkamm der Beljanica. Oben öffnen sich weite Hochweiden, Dolinen und ausgedehnte Panoramen über Ostserbien.",
    "location": "Despotovac / Beljanica"
  },
  "F1-09": {
    "title": "Kopaonik-Höhenweg Nebeske Stolice & Metođe",
    "shortDescription": "Entdecken Sie den Kopaonik abseits der Skipisten auf einer Höhenwanderung zwischen weiten Bergkämmen, den historischen Ruinen von Nebeske Stolice und dem Schutzgebiet Metođe.",
    "longDescription": "Fern der winterlichen Liftanlagen zeigt der Nationalpark Kopaonik unberührte subalpine Natur. Der Weg quert den Höhenzug Nebeske Stolice („Himmlische Sitze“) mit weiten Gebirgsblicken und führt anschließend hinab zu den geschützten Quellen und der stillen Waldschlucht von Metođe.",
    "location": "Nationalpark Kopaonik"
  },
  "F1-10": {
    "title": "Drei-Gipfel-Überschreitung am Povlen",
    "shortDescription": "Erkunden Sie die stillen Gipfel Mali, Srednji und Veliki Povlen durch alte Buchenwälder und Hochweiden im Herzen der Berge von Valjevo.",
    "longDescription": "Der Povlen bildet die höchste Gipfelgruppe im Gebirge von Valjevo (Mali Povlen 1.347 m). Der Weg verbindet alle drei Hauptgipfel durch schattige Laubwälder, Kalksteinfelsen und ruhige Bergwiesen fernab des Massentourismus.",
    "location": "Valjevo-Gebirge / Povlen"
  },
  "G-05": {
    "title": "Traditionelle Opanak-Lederkunst der Šumadija",
    "shortDescription": "Beobachten Sie erfahrene Opančari beim kunstvollen Flechten traditioneller serbischer Lederschuhe mit charakteristischer aufgebogener Spitze (Kljun) aus pflanzlich gegerbten Riemen.",
    "longDescription": "Der Opanak ist Serbiens ikonischer traditioneller Lederschuh, gefertigt in feinster Handflechttechnik. In Werkstätten der Šumadija schneiden Meister pflanzlich gegerbtes Leder in schmale Streifen, flechten Sohle und Oberteil und formen die typische hochgezogene Spitze (Kljun). Vorführungen zeigen überlieferte Werkzeuge, Lederbearbeitung und Volkstrachttradition.",
    "location": "Kragujevac / Šumadija"
  },
  "G-06": {
    "title": "Historische Flusswassermühlen an Gradac & Mionica",
    "shortDescription": "Besuchen Sie jahrhundertealte hölzerne Wassermühlen an kristallklaren Karstflüssen und erleben Sie, wie schwere Mühlsteine Mais zu frischem Vollkornmehl mahlen.",
    "longDescription": "Entlang der reinen Karstgewässer des Gradac und der Zuflüsse der Kolubara halten historische Holzmühlen eine jahrhundertealte Müllertradition lebendig. Über Wasserrinnen angetriebene Horizontalräder drehen schwere Natursteine, die regionalen Mais, Buchweizen und Weizen langsam zu aromatischem Mehl vermahlen. Besucher können die Wasserregulierung beobachten, die Holzbauweise erkunden und frisch gemahlenes Mehl erwerben.",
    "location": "Valjevo / Fluss Gradac"
  },
  "G-08": {
    "title": "Eichen- & Akazien-Küferei im Srem",
    "shortDescription": "Treten Sie ein in traditionelle Küferwerkstätten des Srem und erleben Sie, wie erfahrene Pinteri abgelagerte Eichen- und Akaziendauben über offenem Feuer zu Wein- und Rakija-Fässern formen.",
    "longDescription": "Die reiche Wein- und Rakija-Kultur des Srem ruht seit Generationen auf dem Können der Fassbinder (Pinteri). Aus natürlich getrocknetem heimischem Eichen- und Akazienholz hobeln sie gebogene Dauben, biegen sie behutsam über offenem Feuer ohne Rissbildung und treiben schwere Eisenreifen auf. Besucher verfolgen das Hobeln, Ausbrennen und Zusammenfügen aus nächster Nähe.",
    "location": "Sremska Mitrovica / Fruška Gora"
  },
  "G-09": {
    "title": "Schnitzwerkstätten für Frula & Gajde in Svrljig",
    "shortDescription": "Entdecken Sie in Südostserbien, wie traditionelle Holzflöten (Frula) und Svrljig-Dudelsäcke (Gajde) in Handarbeit geschnitzt, gebohrt und gestimmt werden.",
    "longDescription": "Die Region Svrljig ist berühmt für ihre Volksmusiktradition und ihre Meister des traditionellen Holzblasinstrumentenbaus. Aus abgelagertem Pflaumen-, Ahorn- und Buchsbaumholz bohren und schnitzen die Handwerker Grifflöcher und stimmen die Klangfarbe präzise von Hand. Ein Besuch umfasst Vorführungen des Frula-Schnitzens, des Dudelsackbaus und eine kurze akustische Kostprobe.",
    "location": "Svrljig / Ostserbien"
  },
  "G-10": {
    "title": "Handwerkliche Berghöfe & Käsereien am Pešter-Plateau",
    "shortDescription": "Besuchen Sie traditionelle Hochlandhöfe auf dem Pešter-Plateau und verkosten Sie berühmten Sjenica-Weißkäse, gereift in hölzernen Bottichen.",
    "longDescription": "Hoch oben auf dem windumwehten Pešter-Plateau weiden Schafe und Rinder auf weiten Bergwiesen und liefern die Milch für den berühmten Sjenica-Käse. Die Hirtenfamilien pflegen überlieferte Käsekunst, lassen die frische Milch gerinnen und reifen den Salzlakenkäse in Holzbottichen. Besucher erleben herzliche Berggastfreundschaft, blicken in die Vorratskammern und verkosten handwerklich hergestellte Käsesorten.",
    "location": "Sjenica / Pešter-Plateau"
  },
  "PKG-006": {
    "title": "Piroter Kelimweberei & Wildnis der Stara Planina",
    "shortDescription": "Entdecken Sie die jahrhundertealte, von der UNESCO anerkannte Handwebtradition der Piroter Kelims im Schatten der wilden Gipfel, Wasserfälle und Steindörfer der Stara Planina.",
    "longDescription": "Pirot ist Serbiens Hauptstadt der Teppichwebkunst, weltberühmt für flachgewebte Kelims, die an aufrechten Webstühlen aus dichter heimischer Schafwolle und überlieferten Naturfarben gefertigt werden. Die geometrischen Ornamente und Symbole verbinden balkanische und osmanische Einflüsse. Über der Stadt erhebt sich die Stara Planina mit wilden Hochweiden, roten Felsschluchten und klaren Wasserfällen – eine eindrucksvolle Begegnung mit lebendiger Volkskunst und Bergkultur.",
    "location": "Pirot & Stara Planina"
  },
  "PKG-007": {
    "title": "Felix Romuliana & die Steinweinkeller von Negotin",
    "shortDescription": "Tauchen Sie ein in die spätantike Pracht des UNESCO-Welterbes Felix Romuliana, verbunden mit einer Weinverkostung in den historischen Steinkellern der Rajačke und Rogljevačke Pimnice.",
    "longDescription": "Felix Romuliana (Gamzigrad) ist der monumentale spätantike Kaiserpalast des Galerius aus dem späten 3. und frühen 4. Jahrhundert mit mächtigen Wehrtürmen, feinen Bodenmosaiken und Tempeln. Eine kurze Fahrt nach Osten führt ins Negotin-Tal zu den einzigartigen Steinweindörfern („Pimnice“) von Rajac und Rogljevo. Die im 18. und 19. Jahrhundert ausschließlich für Weinherstellung und Reifung erbauten Keller bewahren autochthone Sorten wie Prokupac und Tamjanika – eine außergewöhnliche Verbindung von römischer Kaiserzeit und ostserbischer Weinkultur.",
    "location": "Zaječar & Negotin-Tal"
  },
  "PKG-008": {
    "title": "Bergrefugium Tara & Drina-Canyon",
    "shortDescription": "Erleben Sie uralte Kiefernwälder, schwindelerregende Ausblicke auf die smaragdgrüne Drina und die endemische Pančić-Fichte im wilden Herzen Westserbiens.",
    "longDescription": "Der Nationalpark Tara ist Westserbiens unberührtes Bergrefugium, bekannt für dichte Kiefern- und Buchenwälder, dramatische Karstschluchten und die seltene Pančić-Fichte (Omorika), ein lebendes Fossil der Eiszeit. Aussichtspunkte wie Banjska Stena eröffnen atemberaubende Blicke über die türkisfarbenen Schleifen des Drina-Canyons, ideal kombiniert mit Waldspaziergängen, E-Bike-Touren, Kajakperspektiven und rustikaler Bergküche.",
    "location": "Nationalpark Tara & Bajina Bašta"
  },
  "PKG-016": {
    "title": "Kaiserliches Erbe von Niš & historische Erinnerung",
    "shortDescription": "Folgen Sie der Geschichte vom Geburtsort Kaiser Konstantins in der Villa Mediana über das osmanische Stambol-Tor bis zum eindringlichen Schädelturm (Ćele Kula).",
    "longDescription": "Niš liegt seit jeher an den großen Kreuzwegen des Balkans. Mediana, die prächtige Sommerresidenz Kaiser Konstantins des Großen, bewahrt über 1.000 m² römischer Mosaiken und Thermen. Jenseits der Nišava schützt die osmanische Festung aus dem 18. Jahrhundert das Stadtzentrum mit Stambol-Tor und Hamam. Den bewegenden Schlusspunkt bildet der 1809 nach der Schlacht am Čegar errichtete Schädelturm (Ćele Kula), abgerundet durch südserbische Gastlichkeit in der Gasse Kazandžijsko Sokače.",
    "location": "Niš & Mediana"
  },
  "PKG-017": {
    "title": "Đavolja Varoš & Mineralrefugium Prolom Banja",
    "shortDescription": "Entdecken Sie rund 200 außergewöhnliche Erdpyramiden mit Steinkappen in der „Teufelsstadt“, gepaart mit erholsamem Mineralwasser-Wellness in Prolom Banja.",
    "longDescription": "Im Radan-Gebirge Südserbiens bildet Đavolja Varoš („Teufelsstadt“) ein seltenes Naturdenkmal aus rund 200 markanten, von schützenden Steinblöcken gekrönten Erdpyramiden. Durch jahrhundertelange Erosion und mineralische Verwitterung geformt, stehen sie neben rötlichen sauren Mineralquellen. Ganz in der Nähe bietet Prolom Banja stark alkalisches Thermalwasser inmitten stiller Eichenwälder – eine stimmige Verbindung aus Geologie und Erholung.",
    "location": "Kuršumlija & Radan-Gebirge"
  },
  "PKG-018": {
    "title": "Unterirdischer Palast Resava & Karstwasserfall Lisine",
    "shortDescription": "Steigen Sie hinab in die 80 Millionen Jahre alten Hallen der Resava-Höhle und genießen Sie anschließend ein Mittagessen am tosenden Wasserfall Veliki Buk in Lisine.",
    "longDescription": "Die Resava-Höhle zählt zu den ältesten und prächtigsten Tropfsteinhöhlen Serbiens, über 80 Millionen Jahre geformt mit farbenreichen Stalaktiten, Stalagmiten und Sintervorhängen. Unweit davon entspringt an den Hängen der Beljanica der Karstwasserfall Lisine (Veliki Buk), der über Kalktuffstufen in ein kristallklares Becken stürzt. Schattige Forellenrestaurants am Bach laden zu frischem Fisch und regionaler Hausmannskost ein.",
    "location": "Despotovac & Beljanica"
  },
  "PKG-024": {
    "title": "Mineralquellen & Thermal-Wellness in Vrnjačka Banja",
    "shortDescription": "Flanieren Sie durch Parkpromenaden der k.-u.-k.-Epoche, überqueren Sie die historische Brücke der Liebe und genießen Sie Mineralquellen in Serbiens königlichem Kurort.",
    "longDescription": "Schon in der römischen Antike als Aquae Orcinae geschätzt und im 19. Jahrhundert vom serbischen Königshaus gefördert, ist Vrnjačka Banja Serbiens traditionsreichster Thermalort. Die Promenade führt vorbei an Villen der Jahrhundertwende, schattigen Parks und sieben Mineralquellen; die Brücke der Liebe (Most ljubavi) gilt als Schauplatz einer der frühesten Liebesschloss-Traditionen aus dem Ersten Weltkrieg. Verbunden mit Forellenküche am Fuß des Goč und moderner Hydrotherapie entsteht ein Tag vollkommener Erholung.",
    "location": "Vrnjačka Banja & Goč"
  },
  "PKG-028": {
    "title": "Ateliers der Naiven Kunst in Kovačica & Handwerk des Banats",
    "shortDescription": "Besuchen Sie die farbenfrohen Ateliers slowakischer Meister der Naiven Kunst in Kovačica, erleben Sie lebendige Staffeleikunst und entdecken Sie Weberei und Keramik des Banats.",
    "longDescription": "Kovačica ist ein weltweites Kulturphänomen, in dem die slowakische Gemeinschaft seit den 1940er-Jahren eine unverwechselbare Schule der Naiven Malerei prägt. Über die Galerie für Naive Kunst hinaus führt dieses Erlebnis in lebendige Heimateliers, darunter das künstlerische Vermächtnis von Zuzana Halupová, sowie in Geigenbauwerkstätten und traditionelle Banater Webstuben – abgerundet durch pannonische Landküche auf regionalen Gehöften.",
    "location": "Kovačica & Padina, Banat"
  }
}
$payload_4c_2$::jsonb;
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
  PERFORM pg_advisory_xact_lock(2026121507);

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
$wave4_4c_2_forward$;

COMMIT;
