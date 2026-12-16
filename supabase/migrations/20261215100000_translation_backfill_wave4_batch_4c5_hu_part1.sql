-- =============================================================================
-- IDEMO — TRANSLATION BACKFILL WAVE 4, BATCH 4C-5: HUNGARIAN (HU) PART 1 — 88 RS RECOMMENDATIONS
-- Migration: 20261215100000_translation_backfill_wave4_batch_4c5_hu_part1.sql
--
-- Scope: 88 published explicit-RS recommendations × 4 core fields (352 fields), locale 'hu'.
-- Safeguards:
--   - Atomic (BEGIN ... COMMIT), pg_advisory_xact_lock(2026121510).
--   - Reuses shared private RLS-locked provenance table:
--       public.translation_backfill_wave4_backup_20261215 (batch_id = '4C-5').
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

DO $wave4_4c_5_forward$
DECLARE
  v_batch_id CONSTANT TEXT := '4C-5';
  v_locale CONSTANT TEXT := 'hu';
  v_payload CONSTANT JSONB := $payload_4c_5$
{
  "1": {
    "title": "Uvac-kanyarulatok",
    "shortDescription": "Az Uvac-szurdok Európa leglátványosabb folyókanyarulatait őrzi. Ez a természetvédelmi terület a fakó keselyű utolsó menedéke, lélegzetelállító kilátással a Molitva-kilátóról.",
    "longDescription": "A délnyugat-szerbiai Pešter-fennsík mészkövébe vájt Uvac-szurdok valódi természeti remekmű. Az Uvac folyó smaragdzöld kanyarulatai évmilliók geológiai munkájának eredményeként kígyóznak a kanyonban. A különleges természetvédelmi terület a fakó keselyű (Gyps fulvus) biztos menedéke, míg a látogatók a barlangrendszer felfedezése után felkapaszkodhatnak az 1247 méteren fekvő Molitva-kilátóra, és megkóstolhatják a híres sjenicai sajtot.",
    "location": "Sjenica"
  },
  "3": {
    "title": "Belgrádi folyóparti éjszakai élet",
    "shortDescription": "Tapasztalja meg Belgrád világhírű éjszakai energiáját a Száva és a Duna találkozásánál: az úszó hajókluboktól (splavovi) az ipari kulturális helyszínekig hajnalig tart a lendület.",
    "longDescription": "Belgrád éjszakai életét a Száva és a Duna mentén horgonyzó úszó klubok, a splavok határozzák meg. Az olyan ikonikus helyszínek, mint a 20/44 elektronikus zenei klub, a Beton Hala elegáns éttermei és klubjai, valamint a történelmi Savamala negyed izgalmas találkozást kínálnak a XIX. századi építészet, az ipari karakter és a kozmopolita szórakozás között.",
    "location": "Belgrád"
  },
  "4": {
    "title": "Vrnjačka Banja",
    "shortDescription": "A „szerb fürdők királynője” az osztrák–magyar fürdőkultúrát ötvözi a balkáni gyógyvízhagyománnyal, hét ásványvízforrással és gondozott parkokkal.",
    "longDescription": "Már a római korban Aquae Orcinae néven ismert Vrnjačka Banja Szerbia legnevesebb gyógyfürdővárosa, amely a XIX. században virágzott fel. Hét ásványvízforrása közül a Toplovič pontosan testhőmérsékletű (36,5 °C). A Szerelem hídja (Most ljubavi), a japánkert, a hatalmas parkok és a korszerű rehabilitációs központok együttesen őrzik a város elegáns fürdőörökségét.",
    "location": "Közép-Szerbia"
  },
  "5": {
    "title": "Zasavica Különleges Természetvédelmi Terület",
    "shortDescription": "Védett vizes élőhely ritka madárvilággal, mangalicákkal és a világ egyik legkülönlegesebb szamártejes sajtjával (Pule) – csendes, vidéki öko-gasztronómiai gyöngyszem.",
    "longDescription": "A Mačva régióban elterülő Zasavica ritka vízi élőhelyek és árterek mozaikja, amely az európai hódnak és több mint 200 madárfajnak nyújt otthont. A rezervátum világszerte ismert a szamártejből és kecsketejből készülő Pule sajtról, a lassú étkezés (Slow Food) filozófiájáról és a mangalicából készült különlegességekről.",
    "location": "Sremska Mitrovica közelében"
  },
  "6": {
    "title": "Karlóca (Sremski Karlovci)",
    "shortDescription": "Szerbia legkifinomultabb barokk kisvárosa és fontos szellemi központja, híres egyedi Bermet boráról és osztrák–magyar kori építészetéről.",
    "longDescription": "Sremski Karlovci a XVIII–XIX. századi barokk elegancia élő múzeumvárosa, ahol 1699-ben megkötötték a karlócai békét. Főbb nevezetességei a Pátriárkai Palota (1892), a Szent Miklós-székesegyház és az 1791-ben alapított első szerb gimnázium. A város legendás bora a több mint húsz fűszernövénnyel érlelt Bermet, amelynek története a mai napig összefonódik a helyi borászatok kultúrájával.",
    "location": "Újvidék közelében"
  },
  "7": {
    "title": "Nikola Tesla Múzeum",
    "shortDescription": "Fedezze fel a zseni örökségét, aki megteremtette a XX. század villamossági alapjait: eredeti találmányok, személyes archívum és Tesla hamvai egyetlen villában.",
    "longDescription": "Az 1952-ben alapított múzeum Dragiša Brašovan 1927-es belgrádi villájában őrzi Nikola Tesla személyes tárgyait, több mint 160 000 eredeti dokumentumát, könyvtárát és arany gömburnáját. A látogatók működő indukciós motorokat és az 500 000 voltos Tesla-tekercset is láthatják; az archívum 2003 óta az UNESCO „A világ emlékezete” programjának része.",
    "location": "Vračar, Belgrád"
  },
  "8": {
    "title": "Zlakusa fazekasfalu",
    "shortDescription": "Ismerje meg az UNESCO szellemi kulturális örökségéhez tartozó, 400 éves agyag- és kalcitkeverékes fazekastechnikát, amelyet nyílt tűzön égetnek ki.",
    "longDescription": "Zlakusa faluban négy évszázada változatlan módszerrel készítik a híres, UNESCO-listás edényeket. A mesterek helyi agyagot őrölt kalcitásvánnyal kevernek, kézi korongon formáznak, majd nyílt gödörben 600–700 °C-on égetnek ki. Az így születő fazekak rendkívül hőállók, és máig a hagyományos lassú főzés elengedhetetlen kellékei.",
    "location": "Zlakusa, Užice"
  },
  "9": {
    "title": "A homok borai (Szabadka / Palics)",
    "shortDescription": "Fedezze fel az egykori Pannon-tenger homokjából születő ásványos borokat és a magyar határ közeli szecessziós borászatok világát.",
    "longDescription": "Észak-Szerbiában, a magyar határ mentén a szabadkai–horgosi homokvidék az egykori Pannon-tenger öröksége. E különleges termőhely friss savú, ásványos borokat ad olyan helyi fajtákból, mint a kadarka és a kövidinka. A szecessziós építészetű Zvonko Bogdan Borászat és a környékbeli pincészetek elegáns északi borkultúrát kínálnak.",
    "location": "Szabadka / Palics"
  },
  "10": {
    "title": "Rakia Bar Belgrád",
    "shortDescription": "A modern rakija-kultúra úttörője Belgrád belvárosában, kifinomult ételpárosításokkal és vezetett kóstolókkal.",
    "longDescription": "A 2003-ban megnyílt Rakia Bar új szintre emelte a szerb gyümölcspárlatok kultúráját. Több mint ötvenféle kézműves rakija – szilva, vilmoskörte, birs és kajszi – érkezik ide Šumadija és Kelet-Szerbia családi főzdéiből, gondosan összeválogatott meze falatok kíséretében.",
    "location": "Belgrád belváros"
  },
  "11": {
    "title": "Zarić Lepárló (Kosjerić)",
    "shortDescription": "Nemzetközi díjakkal elismert, korszerű családi lepárló a gyümölcsösökben gazdag Kosjerić térségében.",
    "longDescription": "A Kosjerić vidékén működő Zarić Lepárló az 1946-ban alapított egykori Povlen főzde hagyományára építve ötvözi a legmodernebb lepárlástechnikát a helyi gyümölcsök karakterével. A Nirvana szilva- és a Nostalgija birspárlat számos nemzetközi elismerést szerzett, bemutatva a szerb gyümölcspárlat-készítés csúcsát.",
    "location": "Kosjerić"
  },
  "12": {
    "title": "Banjska Stena kilátópont",
    "shortDescription": "Csodálja meg Szerbia egyik legdrámaibb panorámáját a smaragdzöld Drina-kanyon fölött a Tara Nemzeti Parkban.",
    "longDescription": "Az 1065 méteres magasságban fekvő Banjska Stena kilátópont lenyűgöző, függőleges rálátást nyújt az ezer méter mély Drina-kanyonra és a Perućac-tó smaragd vizére. A kilátóhoz vezető ösvény az endemikus szerb luc (Pančić-luc, Picea omorika) sűrű erdein halad át, napkeltekor pedig a pára és a mészkősziklák páratlan látványt teremtenek.",
    "location": "Tara Nemzeti Park"
  },
  "13": {
    "title": "Đavolja Varoš (Ördögváros)",
    "shortDescription": "Több mint 200, erózió formálta kőoszlopból álló ritka természeti csoda, amelyet ősi helyi legendák öveznek.",
    "longDescription": "A Kuršumlija közelében található Đavolja Varoš 202 andezitkő-sapkás földpiramisból áll, amelyek 2 és 15 méter közötti magasságúak. A vulkáni tufa évezredes eróziója mellett két erősen savas, vöröses ásványvízforrás – a Đavolja voda és a Crveno vrelo – is kíséri a helyszínt, amelyet a kővé vált násznép legendája tesz még emlékezetesebbé.",
    "location": "Kuršumlija"
  },
  "14": {
    "title": "Dr. Kozarev Bőrgyógyászati Klinika",
    "shortDescription": "Belgrád elismert bőrgyógyászati központja lézeres orvoslással és regeneratív esztétikai szakértelemmel a Vračar negyedben.",
    "longDescription": "A több mint harmincéves klinikai tapasztalattal rendelkező dr. Jasmina Kozarev vezetésével működő intézmény a lézeres bőrgyógyászat, a bőronkológiai szűrés és a regeneratív orvoslás regionális viszonyítási pontja, amely a belgrádi orvosi iskola alaposságát nyugodt, diszkrét járóbeteg-ellátással ötvözi.",
    "location": "Vračar, Belgrád"
  },
  "15": {
    "title": "Dr. Popović Fogászati Klinika",
    "shortDescription": "Korszerű implantológia és digitális CAD/CAM fogászati rehabilitáció nemzetközi páciensek számára Belgrád Vračar negyedében.",
    "longDescription": "Dr. Marko Popović vezetésével ez a vračari klinika összetett szájsebészeti beavatkozásokra, digitális mosolytervezésre és teljes rehabilitációra szakosodott. Elismert európai implantációs rendszerekkel és átlátható, több lépésre bontott ellátási renddel teszi lehetővé, hogy a kezelések könnyedén illeszkedjenek egy belgrádi látogatáshoz.",
    "location": "Vračar, Belgrád"
  },
  "16": {
    "title": "Felix Romuliana",
    "shortDescription": "Galerius római császár UNESCO-védett palotaegyüttese páratlan késő római padlómozaikokkal.",
    "longDescription": "A Zaječar melletti Gamzigradban fekvő Felix Romuliana Galerius császár (ur. 293–311) édesanyjáról elnevezett reprezentatív palotája volt. A húsz toronnyal erősített erődítésfalak, a két templom maradványai, valamint a Dionüszosz- és a Vadászok-mozaik a késő antik művészet kiemelkedő emlékei.",
    "location": "Gamzigrad, Zaječar"
  },
  "17": {
    "title": "Viminacium Régészeti Park",
    "shortDescription": "Ókori római tartományi főváros és légiós tábor, feltárt római hajókkal és őskori mamutcsontvázzal.",
    "longDescription": "Viminacium Moesia Superior római provincia fővárosa és a Legio VII Claudia fontos katonai központja volt, fénykorában közel 40 000 lakossal. Az amfiteátrum, a padlófűtéses fürdők és a mauzóleum mellett a Mamutpark őrzi a 27 méter mélyről előkerült ősmamut-csontvázat is.",
    "location": "Kostolac, Požarevac"
  },
  "18": {
    "title": "Vaskapu-szoros (Đerdap)",
    "shortDescription": "Európa leghosszabb folyami szorosa, ahol a Duna áttöri a Kárpátokat – római határörökség, történelmi emlékek és lenyűgöző sziklafalak.",
    "longDescription": "A Đerdap-szoros négy kanyonból és három medencéből álló hatalmas dunai átjáró, amely az ókorban a Római Birodalom limesét képezte. A sziklába vésett Tabula Traiana (Kr. u. 100) máig emlékeztet Traianus császár útjára, miközben a Duna a Kazán-szorosban alig 150 méterre szűkül össze és 90 méter mélyre nyúlik.",
    "location": "Galambóc–Donji Milanovac"
  },
  "19": {
    "title": "Galambóc vára (Golubac)",
    "shortDescription": "A Balkán egyik legszebb középkori dunai erődítménye, amely tíz tornyával őrzi a Vaskapu-szoros bejáratát.",
    "longDescription": "A XIV. században épült, majd Stefan Lazarević despota által 1403-ban kibővített Galambóc vára évszázadokon át kulcsfontosságú dunai végvár volt szerb, magyar és oszmán kézen. A 2019-es átfogó helyreállítás óta színvonalas történelmi emlékparkként várja a látogatókat közvetlenül a Duna partján.",
    "location": "Galambóc (Golubac)"
  },
  "20": {
    "title": "Lepenski Vir",
    "shortDescription": "Európa egyik legjelentősebb mezolitikus régészeti lelőhelye mintegy 8000 éves múlttal, rejtélyes halszerű kőszobrokkal.",
    "longDescription": "A Dragoslav Srejović által 1967-ben feltárt Lepenski Vir a Kr. e. 9500–6000 közötti időszak egyik legkorábbi tervezett települése, jellegzetes trapéz alaprajzú házaival és Európa legrégebbi monumentális homokkő szobraival. A modern, fényárban úszó múzeum az eredeti feltárás fölött mutatja be e korai dunai civilizáció világát.",
    "location": "Donji Milanovac közelében"
  },
  "21": {
    "title": "Fruška Gora (Tarcal-hegység)",
    "shortDescription": "A Vajdaság „Szent Hegye” erdei nyugalmat, tizenhat ortodox kolostort, családi borászatokat és lassú vidéki gasztronómiát egyesít.",
    "longDescription": "A Pannon-síkságból kiemelkedő Fruška Gora Észak-Szerbia kulturális és természeti menedéke. Történelmi kolostorai mellett gondozott erdei túraösvények, kolostori mézek és butikborászatok várják azokat, akik egy-három napos, csendes feltöltődésre vágynak.",
    "location": "Fruška Gora Nemzeti Park"
  },
  "22": {
    "title": "Mokra Gora",
    "shortDescription": "Szerbia egyik legfilmszerűbb hegyvidéki élménye a legendás Šargan Nyolcas kisvasúttal és hagyományos faépítészettel.",
    "longDescription": "Mokra Gora nosztalgikus utazás a nyugat-szerbiai hegyek közé. Központi látványossága a hegyoldalban nyolcas alakban kanyargó, alagutakkal és viaduktokkal teli Šargan Nyolcas műemlékvasút, amelyet a közeli Drvengrad faépítészeti hangulata és tiszta hegyi levegője tesz teljessé.",
    "location": "Zlatibori körzet"
  },
  "23": {
    "title": "Silosi Belgrád",
    "shortDescription": "Ipari kultúra a Duna partján: egykori gabonasilók művészeti installációk, elektronikus zene és városi megújulás központjává alakítva.",
    "longDescription": "A Dorćol Duna-partján magasodó négy 28 méteres gabonasiló ma a Gaia Mozgalom kulturális, ökológiai és kortárs művészeti központja. Karakteres akusztikájukkal kísérleti zenei esteknek, kiállításoknak és közösségi programoknak adnak otthont, megmutatva Belgrád kreatív, élő arcát.",
    "location": "Dorćol, Belgrád"
  },
  "24": {
    "title": "Čigota Szakkórház (Zlatibor)",
    "shortDescription": "A Zlatibor-hegység elismert egészségügyi intézménye pajzsmirigy-endokrinológiára, anyagcsere-diagnosztikára és hegyi klímaterápiára szakosodva.",
    "longDescription": "Az 1989 óta működő Čigota Szakkórház ezer méteres tengerszint feletti magasságban, fenyőerdők közepette ötvözi az orvosilag felügyelt anyagcsere- és pajzsmirigy-programokat a zlatibori hegyi levegő regeneráló erejével.",
    "location": "Zlatibor-hegység"
  },
  "25": {
    "title": "Rajačke Pimnice",
    "shortDescription": "Több mint 270 XVIII–XX. századi kőből épült borospincéből álló különleges kelet-szerbiai borfalu.",
    "longDescription": "A Negotin közelében fekvő Rajačke Pimnice egyedülálló kőpince-település, amelyet Rajac lakói kizárólag bor készítésére és érlelésére építettek helyi homokkőből és tölgyfából. A közeli XVIII. századi temető napmotívumos sírkövei és a ritka fekete tamjanika bor különleges hangulatot adnak a látogatásnak.",
    "location": "Negotin közelében"
  },
  "26": {
    "title": "Stara Planina",
    "shortDescription": "Szerbia egyik legkevésbé beépített hegysége vad természettel, látványos vízesésekkel és élő pásztorhagyományokkal.",
    "longDescription": "A Balkán-hegységhez tartozó Stara Planina ad otthont Közép-Szerbia legmagasabb csúcsának, a 2169 méteres Midžornak. A kőből épült Gostuša falu, a 25 méteres Tupavica-vízesés, a magashegyi sajtok és a gyógynövény-gyűjtés hagyománya ritka csendet és hiteles hegyi kultúrát kínál.",
    "location": "Délkelet-Szerbia"
  },
  "27": {
    "title": "Homa Étterem",
    "shortDescription": "Belgrád modern csúcsgasztronómiájának úttörője Dorćolban, letisztult térrel és kifinomult kóstolómenükkel.",
    "longDescription": "A Filip Ćirić séf vezette Homa a belgrádi fine dining meghatározó intézménye. Minimalista környezetben nyolc- és tizenkét fogásos kóstolómenükben dolgozza fel a helyi alapanyagokat – például a mangalicát és az erdei szarvasgombát – modern európai technikával; a Michelin Guide által is ajánlott étterem.",
    "location": "Dorćol, Belgrád"
  },
  "29": {
    "title": "Kalemegdanska Terasa",
    "shortDescription": "Naplementés vacsora és élő dzsessz a belgrádi erőd falai között, páratlan kilátással a Száva és a Duna összefolyására.",
    "longDescription": "A Belgrádi Erőd XV. századi Zindan-kapuja mellett működő Kalemegdanska Terasa évtizedek óta a főváros elegáns találkozóhelye. A francia ihletésű konyha, a Nagy Hadi-szigetre és a folyók találkozására nyíló kilátás, valamint az esti élő dzsessz időtlen belgrádi hangulatot teremt.",
    "location": "Kalemegdan, Belgrád"
  },
  "30": {
    "title": "Drvengrad (Küstendorf)",
    "shortDescription": "Emir Kusturica filmrendező által megalkotott művészi fahegyi falu, a hagyományos népi építészet és a mozi világának találkozása.",
    "longDescription": "A Mokra Gora-i Mećavnik dombon álló Drvengrad eredeti vidéki faépületek áthelyezésével született meg Kusturica 2004-es filmjéhez. A Szent Száva-templom, a művészmozi és az éves filmfesztivál különleges kulturális találkozóponttá teszik a nyugat-szerbiai hegyek között.",
    "location": "Mokra Gora"
  },
  "31": {
    "title": "Drugstore Belgrád",
    "shortDescription": "Egykori ipari vágóhídban működő underground elektronikus zenei központ Palilulában, Belgrád nyers klubkultúrájának jelképe.",
    "longDescription": "A Palilula negyed hatalmas, nyersbeton csarnokaiban működő Drugstore a délkelet-európai elektronikus zenei színtér meghatározó helyszíne. A tömegrendezvények helyett a hangminőségre, a kísérleti művészetre és az ipari tér különleges atmoszférájára összpontosít.",
    "location": "Palilula, Belgrád"
  },
  "32": {
    "title": "Tara Nemzeti Park",
    "shortDescription": "Szerbia egyik legtisztább levegőjű hegyvidéki menedéke sűrű fenyvesekkel, mély kanyonokkal és az ikonikus Banjska Stena kilátóval.",
    "longDescription": "A Tara Nemzeti Park az 1875-ben Josif Pančić által felfedezett, reliktum szerb luc (Picea omorika) otthona, egyben a barna medve és ritka madárfajok védett élőhelye. Az ezer méter mély Drina-kanyon fölött húzódó erdők valódi digitális és szellemi feltöltődést nyújtanak.",
    "location": "Nyugat-Szerbia"
  },
  "33": {
    "title": "Tri Šešira (Három Kalap)",
    "shortDescription": "Belgrád egyik legrégebbi és legismertebb hagyományos vendéglője a bohém Skadarlija negyedben, XIX. századi városi vendéglátással.",
    "longDescription": "Az 1864-ben alapított Tri Šešira a Skadarlija legrégebbi étterme, amely a régi Belgrád vendéglátó hagyományait őrzi. Lassan főtt szerb egytálételei, parázson sült fogásai és az élő akusztikus óvárosi zene (starogradska) időtlen kulturális élményt adnak.",
    "location": "Skadarlija, Belgrád"
  },
  "34": {
    "title": "Szabadka és Palics",
    "shortDescription": "Kifinomult szecessziós kulturális központ Észak-Vajdaságban, Zsolnay-kerámiával díszített palotákkal és történelmi tóparti üdülőhellyel.",
    "longDescription": "Szabadka a magyar szecessziós építészet egyik európai fellegvára, élén a Raichle-palotával (1904) és a Városházával. A közeli Palicsi-tó már 1880-ban megrendezte saját sportjátékait, míg a Zsolnay-kerámiák és a homoki borok gazdag közép-európai hangulatot árasztanak.",
    "location": "Észak-Vajdaság"
  },
  "35": {
    "title": "Belgrádi regeneratív klinikák",
    "shortDescription": "Korszerű esztétikai orvoslás és japán stílusú fejbőr-spa kezelések Belgrád központjában, szakmai alapossággal és nyugodt környezetben.",
    "longDescription": "Belgrád Vračar és belvárosi klinikái egyre ismertebbek a regeneratív bőrgyógyászat, a PRP-kezelések és a mély relaxációt adó japán head spa rituálék terén, elegáns városi pihenéssel összekapcsolva.",
    "location": "Belgrád központ"
  },
  "36": {
    "title": "Antalfalva (Kovačica) naiv művészete",
    "shortDescription": "Világszerte elismert népművészeti festőiskola a bánáti szlovák közösségben, színpompás, álomszerű falusi jelenetekkel.",
    "longDescription": "Kovačica az 1940-es évek óta a naiv festészet nemzetközileg ismert központja. Legnevesebb alkotója, az UNICEF által is elismert Zuzana Halupová (1925–2001) és kortársai élénk, őszinte képeikben őrzik a pannon falusi élet világát.",
    "location": "Dél-Bánát"
  },
  "37": {
    "title": "Ambar Étterem",
    "shortDescription": "Modern balkáni kis tányéros gasztronómia a Száva-parti Beton Halában, az ajvártól és kajmaktól a kreatív grillfogásokig.",
    "longDescription": "A történelmi vöröstéglás Beton Hala raktárépületben működő Ambar korszerű, megosztásra tervezett balkáni kóstolótálakban értelmezi újra a szerb ízeket, bőséges kézműves bor- és több mint negyvenféle rakijaválasztékkal.",
    "location": "Beton Hala, Belgrád"
  },
  "38": {
    "title": "Ovčar–Kablar-szoros",
    "shortDescription": "A „szerb Athosz-hegy”: tíz középkori kolostor a Nyugati-Morava meredek sziklái között, csendes, elmélyült utazáshoz.",
    "longDescription": "A Čačak közelében kanyargó Ovčar–Kablar-szoros tíz középkori kolostort – köztük a Blagoveštenje és a Nikolje kolostort – rejt a sűrű erdők között. A védett táj egyszerre kínál szép túraútvonalakat, gyógyvizet és évszázados szellemi nyugalmat.",
    "location": "Čačak közelében"
  },
  "39": {
    "title": "Hype Belgrád",
    "shortDescription": "Kifinomult folyóparti klubkultúra a Száva partján, minőségi zenével, koktélokkal és kivilágított erődpanorámával.",
    "longDescription": "A Száva-part egyik legismertebb lounge- és klubhelyszíne, a Hype igényes világítással, szakértő bárkultúrával és a kivilágított Belgrádi Erődre nyíló kilátással kínál elegáns bepillantást a város éjszakai életébe.",
    "location": "Száva-part, Belgrád"
  },
  "40": {
    "title": "Zepter Hotel & Wellness",
    "shortDescription": "Átfogó wellness-szálloda Vrnjačka Banjában, amely a kényelmes vendéglátást megelőző egészségprogramokkal és fürdőterápiával ötvözi.",
    "longDescription": "A vrnjačka banjai Zepter Hotel a város kétezer éves gyógyvízhagyományát ötvözi modern fényterápiás, táplálkozási és légúti regeneráló programokkal, nyugodt parkos környezetben.",
    "location": "Vrnjačka Banja"
  },
  "41": {
    "title": "Humska Cigar Lounge",
    "shortDescription": "Kifinomult esti városi kultúra prémium whiskykre és szivarokra hangolva – csendesebb, elegáns alternatíva a nyüzsgő klubélethez képest.",
    "longDescription": "A Senjak és Vračar negyedek elegáns hangulatában megbújó Humska Cigar Lounge bőrfoteleivel, sötét faburkolataival és válogatott single malt italaival nyugodt, beszélgetésre hívó esti menedéket kínál.",
    "location": "Senjak / Vračar, Belgrád"
  },
  "42": {
    "title": "Salon 1905",
    "shortDescription": "Ünnepélyes fine dining a történelmi Geozavod palotában, a századelős pompát klasszikus európai konyhatechnikával ötvözve.",
    "longDescription": "Az 1907–1910 között Nikola Nestorović és Andra Stevanović által tervezett Belgrádi Szövetkezeti Palotában (Geozavod) működő Salon 1905 márványból, bronzból és aranyozásból álló belső terével a Balkán egyik legpazarabb étterme, ahol helyi alapanyagok találkoznak klasszikus európai konyhaművészettel.",
    "location": "Savamala, Belgrád"
  },
  "43": {
    "title": "Szerbiai gyógyfürdő-rehabilitáció",
    "shortDescription": "Fejlett orvosi rehabilitációs és gyógyfürdő-hálózat mozgásszervi és légúti felépüléshez Szerbia több fürdővárosában.",
    "longDescription": "Szerbia tizenkilenc szakosodott gyógyfürdőkórháza – köztük Ribarska Banja és Vrdnik – természetes ásványvizekre és több évtizedes balneológiai szakértelemre építve kínál műtét utáni, reumatológiai és mozgásszervi rehabilitációs programokat.",
    "location": "Több gyógyfürdőváros"
  },
  "44": {
    "title": "Sirogojno Szabadtéri Néprajzi Múzeum",
    "shortDescription": "Hiteles szabadtéri skanzen a XIX. századi hegyvidéki életről, a világhírű sirogojnói kézi kötés hagyományának otthona.",
    "longDescription": "A Zlatibor régióban található „Staro Selo” szabadtéri múzeum több mint negyven, akár 150 éves dinári gerendaházat (brvnara) őriz eredeti berendezéssel. A falu egyben a hetvenes években Párizs kifutóit is meghódító Sirogojno kézi kötött gyapjúruhák szülőhelye.",
    "location": "Zlatibor régió"
  },
  "45": {
    "title": "Niši erőd",
    "shortDescription": "Római alapokra épült oszmán kori erőd Nagy Konstantin szülővárosában, a dél-balkáni kultúrák élő találkozóhelye.",
    "longDescription": "Az 1723-ban emelt oszmán kori Niši erőd az ókori római Naissus és bizánci romok fölött áll. Falai között megtalálható a XVI. századi Bali-bég mecset, a római kőtár és a török fürdő, nyaranta pedig a nemzetközi Nišville Jazz Fesztivál ad neki különleges életet.",
    "location": "Niš, Dél-Szerbia"
  },
  "46": {
    "title": "Resava-barlang",
    "shortDescription": "A Balkán egyik legszebb látogatható cseppkőbarlangja, több tízmillió éves föld alatti csarnokokkal és színes kalcitképződményekkel.",
    "longDescription": "Az 1962-ben felfedezett, 4,5 km hosszú Resava-barlangból 800 méter kivilágított útvonalon járható be állandó 7 °C-os hőmérsékletben. Nyolcvanmillió éves termei vörös és fehér kalcitképződményekkel nyűgöznek le, és remekül összeköthetők a közeli Manasija kolostorral.",
    "location": "Közép-Kelet-Szerbia"
  },
  "47": {
    "title": "Comunale Caffè e Cucina",
    "shortDescription": "Kortárs belgrádi nagyvárosi hangulat a Száva partján: mediterrán ihletésű konyha ipari eleganciával a Beton Halában.",
    "longDescription": "A Beton Hala vöröstéglás csarnokában működő Comunale hosszú közösségi asztalaival olasz és adriai ízeket – lassan kelesztett pizzákat, friss tengeri fogásokat – kínál naplementés folyóparti környezetben.",
    "location": "Beton Hala, Belgrád"
  },
  "48": {
    "title": "Lazarev-kanyon",
    "shortDescription": "Szerbia egyik legvadabb és legmélyebb mészkőkanyonja sűrű erdőkkel és több mint hetven barlanggal.",
    "longDescription": "A Bor közelében húzódó Lazarev-kanyon Kelet-Szerbia legmélyebb és leghosszabb szurdoka, 4,5 kilométeren át magasodó függőleges mészkőfalakkal. Több mint 70 barlangja – köztük a híres Lazareva pećina – és érintetlen élővilága valódi vadonélményt nyújt.",
    "location": "Bor közelében"
  },
  "49": {
    "title": "Mediana Régészeti Lelőhely",
    "shortDescription": "Nagy Konstantin császár egykori vidéki palotája az ókori Naissus határában, kivételes római padlómozaikokkal.",
    "longDescription": "A IV. század fordulóján épült Mediana a római császári reprezentáció remekműve: perisztiliumos villájában közel 1000 négyzetméternyi padlómozaik maradt fenn, köztük a geometrikus és a Folyóisten-ábrázolásokkal. Felújított látogatóterével a milánói ediktum korát hozza közel.",
    "location": "Niš határában"
  },
  "50": {
    "title": "Divčibare klimatikus üdülőhely",
    "shortDescription": "Nyugodt, fenyőerdőkkel övezett nyugat-szerbiai hegyi fennsík tiszta levegővel és csendes erdei sétákkal.",
    "longDescription": "A Maljen-hegység 980 méter magasan fekvő fennsíkja 1932 óta hivatalos klimatikus gyógyhely, ahol a mediterrán és a kontinentális légáramlatok találkoznak. A csendes fenyvesek és a Crni Vrh-hez vezető kíméletes túraösvények valódi nyugalmat adnak a zsúfolt síközpontoktól távol.",
    "location": "Nyugat-Szerbia"
  },
  "51": {
    "title": "Belgrádi design-negyedek (Cetinjska & Dorćol)",
    "shortDescription": "A főváros kreatív lüktetése: egykori sörfőzdék és raktárak udvarai galériákkal, dzsesszklubokkal és független bárokkal.",
    "longDescription": "A Cetinjska egykori sörgyári udvara és a környező dorćoli utcák Belgrád kortárs kreatív életének központjai. A megújult ipari terekben galériák, kávézók, koncepcióüzletek és klubok teremtenek élénk városi kulturális párbeszédet.",
    "location": "Dorćol / Cetinjska, Belgrád"
  },
  "52": {
    "title": "Piroti gasztronómia és szőnyegörökség",
    "shortDescription": "Délkelet-Szerbia mélyen hiteles hegyvidéki konyhája érlelt kaskaval sajttal, préselt kolbásszal és a híres piroti kilim kultúrájával.",
    "longDescription": "Pirot egyszerre őrzi a XVI. század óta élő, UNESCO által elismert piroti kilim szövés hagyományát és a földrajzi oltalommal védett kulináris kincseket, mint a peglana kobasica (préselt kolbász) és a piroti kaskaval sajt.",
    "location": "Délkelet-Szerbia"
  },
  "54": {
    "title": "Szent Száva-templom",
    "shortDescription": "A világ egyik legnagyobb ortodox temploma Belgrádban, lenyűgöző arany mozaikbelsővel és márvány altemplommal.",
    "longDescription": "A Vračar-fennsíkon emelkedő Szent Száva-templom 70 méter magas kupolájával és 15 000 négyzetméternyi arany mozaikdíszítésével a szerb–bizánci építészeti hagyomány monumentális alkotása. Altemploma márványával és aranyozásával különösen lenyűgöző.",
    "location": "Vračar, Belgrád"
  },
  "55": {
    "title": "Šumadija borútjai",
    "shortDescription": "Szerbia legdinamikusabban fejlődő modern borvidéke lankás dombokkal, családi pincészetekkel és királyi borhagyománnyal.",
    "longDescription": "A gyakran „szerb Toszkánaként” emlegetett Šumadija dombjain olyan modern pincészetek, mint az Aleksandrović és a Radovanović, az 1920-as évek oplenaci királyi borászati örökségét élesztették újjá. A sauvignon blanc és a rajnai rizling mellett az őshonos prokupac adja a vidék különleges karakterét.",
    "location": "Közép-Szerbia"
  },
  "56": {
    "title": "Oplenac és a Királyi Mauzóleum",
    "shortDescription": "A modern Szerbia dinasztikus központja Topolában: fehér márvány dombtetői templom 40 millió darabos mozaikbelsővel.",
    "longDescription": "I. Péter Karađorđević király alapítása, a Szent György-templom belső terét 725 mozaikkompozíció borítja 15 000 üvegárnyalatból, hűen megidézve Szerbia legfontosabb középkori kolostori freskóit a Studenicától Mileševáig, nyugodt királyi park közepén.",
    "location": "Topola, Közép-Szerbia"
  },
  "57": {
    "title": "Kopaonik hegyi üdülőhely",
    "shortDescription": "Szerbia vezető magashegyi központja: egész évben síelés, túrázás és magas színvonalú wellness a „Nap hegyén”.",
    "longDescription": "Az évi mintegy 160 napsütéses napjáról elnevezett Kopaonik a középkorban fontos bányavidék volt, ma pedig Szerbia legfejlettebb alpesi hangulatú sí- és természetközpontja. A nemzeti park ritka endemikus növényfajokat véd, tiszta hegyi levegővel és minőségi szállodákkal.",
    "location": "Dél-Szerbia"
  },
  "58": {
    "title": "Ó-Zimony (Zemun) folyóparti kafanái",
    "shortDescription": "Hiteles Duna-parti vendéglátás Zimony óvárosában: friss halételek, osztrák–magyar kori utcakép és akusztikus tamburazene.",
    "longDescription": "Az 1934-ig önálló Zimony mindmáig őrzi közép-európai hangulatát. A Duna-rakpart hagyományos halászcsárdái és kafanái az 1896-os Gardoš-torony (Millenniumi torony) alatt kínálnak friss halászlét (riblja čorba) és óvárosi zenét békés, lassú ritmusban.",
    "location": "Zimony (Zemun), Belgrád"
  },
  "59": {
    "title": "Gostuša (a Kőfalu)",
    "shortDescription": "Építészeti különlegesség a Stara Planina lábánál: teljes egészében kőből, fából és agyagból épült falu, kőlap tetőkkel.",
    "longDescription": "A Zavoj-tó közelében fekvő Gostuša Europa Nostra-díjjal elismert népi építészeti együttes, ahol a házak és a tetőfedések is helyi kézzel megmunkált kőből, fából és sárból készültek. Cement és üveg nélkül őrzi a balkáni hegyi kőfaragók és pásztorok évszázados tudását.",
    "location": "Stara Planina régió"
  },
  "60": {
    "title": "Belgrade Waterfront tetőteraszai",
    "shortDescription": "A kortárs belgrádi nagyvárosi élet csúcspontja: elegáns tetőbárok és éttermek a Száva tükröződő vize fölött.",
    "longDescription": "A Száva-promenád mentén kialakult Belgrade Waterfront új kozmopolita arculatot adott a folyópartnak. Tetőteraszai és éttermei látványos panorámát kínálnak a folyók összefolyására és Belgrád történelmi hídjaira.",
    "location": "Száva-part, Belgrád"
  },
  "61": {
    "title": "Prolom Banja",
    "shortDescription": "Ritka, erősen lúgos (pH 8,8) Prolom gyógyvizéről és tiszta déli hegyi levegőjéről híres, békés gyógyfürdő.",
    "longDescription": "A Radan-hegység mélyéből feltörő alacsony ásványianyag-tartalmú, magas lúgosságú Prolom víz anyagcsere- és bőrgyógyászati regeneráló hatásáról ismert. A csendes, szennyeződésmentes hegyi fürdő remekül összeköthető a közeli Đavolja Varoš meglátogatásával.",
    "location": "Dél-Szerbia"
  },
  "62": {
    "title": "Carska Bara vizes élőhely",
    "shortDescription": "A Balkán egyik leggazdagabb madárrezervátuma a Béga és a Tisza találkozásánál, nádrengetegek és csatornák világában.",
    "longDescription": "A Ramsari Egyezmény által védett Carska Bara a pannon puszta, a fűzligetek és a holtágak mozaikja, több mint 250 madárfaj – köztük a vörös gém és a rétisas – otthona. A csendes hajózás az Öreg-Bégán teljes nyugalmat ad.",
    "location": "Nagybecskerek (Zrenjanin) közelében"
  },
  "63": {
    "title": "Kézműves rakija-főzdék",
    "shortDescription": "Felfedezőút Szerbia kézműves gyümölcspárlat-kultúrájában: családi főzdék termőhelyi szilva-, birs- és kajszipárlatokkal.",
    "longDescription": "A szerb kézműves rakija-mozgalom a mennyiség helyett a fajtatisztaságra és a termőhelyre épít. A Šumadija és Nyugat-Szerbia családi főzdéiben olyan helyi fajtákból, mint a Crvena Ranka szilva, szerb tölgyfahordóban érlelt, gazdag aromájú párlatok születnek.",
    "location": "Több régió"
  },
  "64": {
    "title": "Avala-torony és hegy",
    "shortDescription": "Belgrád ikonikus panoráma-kilátója és erdős kirándulóhelye, a modern kitartás és a történelmi emlékezet jelképe.",
    "longDescription": "A 204,68 méter magas Avala-torony – amelyet 1999-es lerombolása után 2010-ben építettek újjá – a Balkán legmagasabb építménye. Közelében áll Ivan Meštrović 1938-as fekete márvány Ismeretlen Hős emlékműve, a kilátóból pedig a Duna síkságától Šumadija dombjaiig nyílik körpanoráma.",
    "location": "Avala, Belgrád határában"
  },
  "65": {
    "title": "EXPO 2027 Belgrád Komplexum",
    "shortDescription": "Az EXPO 2027 jövőbe mutató központja Surčinban, a „Játék az emberiségért” téma jegyében tervezett modern városrész.",
    "longDescription": "A belgrádi Surčinban épülő 250 000 négyzetméteres EXPO 2027 komplexum fenntartható pavilonokkal, körforgásos építészeti megoldásokkal és a Nemzeti Stadionnal mutatja be a jövőorientált, innovatív Belgrád vízióját.",
    "location": "Surčin, Belgrád"
  },
  "66": {
    "title": "Sirogojnói kézi kötött gyapjúruhák",
    "shortDescription": "Világhírű, kézzel kötött hegyvidéki gyapjúdarabok népi motívumokkal – időtlen kézműves örökség, amely egykor a párizsi kifutókat is meghódította.",
    "longDescription": "A hetvenes években Párizs, Róma és New York divatvilágában is elismert Sirogojno Style kézzel kötött gyapjúruhái puha hegyi gyapjúból, stilizált pannon és virágmotívumokkal készülnek, ötvözve a vidéki kézművességet a tartós eleganciával.",
    "location": "Sirogojno / Több helyszín"
  },
  "67": {
    "title": "Piroti kilim szövőműhely",
    "shortDescription": "Az UNESCO szellemi kulturális örökségének listájára felvett (2026. december) kétoldalas, függőleges szövőszéken szőtt geometrikus szőnyegművészet.",
    "longDescription": "A 2026 decemberében az UNESCO emberiség szellemi kulturális örökségének reprezentatív listájára felvett piroti kilimszövés 95 hagyományos mintát és 122 díszítőelemet őriz. A helyi hegyi gyapjúból és természetes festékekből, függőleges szövőszéken készülő kétoldalas szőnyegek egykor uralkodói ajándékok voltak, és ma is a Balkán legjelentősebb textilkincsei közé tartoznak.",
    "location": "Pirot, Délkelet-Szerbia"
  },
  "68": {
    "title": "Bitef Színház és Fesztivál",
    "shortDescription": "Az avantgárd színház nemzetközi fellegvára 1967 óta, Belgrád legmerészebb kortárs színpadi hagyománya.",
    "longDescription": "A Mira Trailović és Jovan Ćirilov által 1967-ben alapított BITEF évtizedeken át Kelet és Nyugat színházi hídja volt, ahol Peter Brook, Pina Bausch és Robert Wilson is vendégszerepelt. A Dorćolban, egy egykori templom épületében működő Bitef Színház egész évben folytatja ezt a kísérletező szellemiséget.",
    "location": "Dorćol, Belgrád"
  },
  "69": {
    "title": "Szerb Nemzeti Színház (Újvidék)",
    "shortDescription": "A szerbek legrégebbi hivatásos színháza, a „szerb Athén” monumentális fehér márvány kulturális jelképe.",
    "longDescription": "Az 1861-ben alapított újvidéki Szerb Nemzeti Színház (SNP) 1981-ben átadott, három színpaddal rendelkező fehér márvány épülete a Vajdaság szellemi központja, kiemelkedő opera-, balett- és prózai előadásokkal.",
    "location": "Újvidék központ"
  },
  "70": {
    "title": "Gučai Trombitafesztivál helyszíne",
    "shortDescription": "A világ legnagyobb rézfúvós találkozója: nyers, elsöprő balkáni zenei energia és virtuóz trombitajáték.",
    "longDescription": "Guča a balkáni rézfúvós zene (trubači) legendás fővárosa, ahol a XIX. századi katonazenekari hagyomány és a virtuóz roma zenei örökség találkozik. Az évente több százezer látogatót vonzó fesztivál felejthetetlen, eleven kulturális élmény.",
    "location": "Guča, Délnyugat-Szerbia"
  },
  "71": {
    "title": "Belgrádi Jazz Fesztivál helyszínei",
    "shortDescription": "1971 óta élő, kifinomult városi hagyomány: világszínvonalú dzsessz Belgrád elegáns koncerttermeiben és pinceklubjaiban.",
    "longDescription": "Belgrád 1971 óta fogadja a dzsessz legnagyobb alakjait – Miles Davistől Ella Fitzgeraldig. A Dom Omladine és az MTS Hall hangversenytermei mellett a belvárosi klubok egész évben őrzik az élő improvizáció szellemét.",
    "location": "Belgrád belváros"
  },
  "72": {
    "title": "Vajdasági tanyák (Salaš)",
    "shortDescription": "A pannon síkság igazi „Slow Food” élménye: többórás vidéki lakomák történelmi XIX. századi tanyákon.",
    "longDescription": "A vajdasági tanyavilág – élén az olyan ikonikus helyekkel, mint a Salaš 137 – a XIX. századi vidéki vendéglátás békés ritmusát őrzi. Lassan sült kacsa, házi rétes, helyi borok és akusztikus tamburazene teszi felejthetetlenné az itt töltött délutánokat.",
    "location": "Újvidék környéke / Több helyszín"
  },
  "74": {
    "title": "Selyemszál-kézművesség (Pancsova)",
    "shortDescription": "A ritka pannon selyemszövés örökségének megőrzése: történelmi eljárásokkal, kézzel készített selyemtextíliák és kiegészítők.",
    "longDescription": "Pancsova Mária Terézia idején a Habsburg Birodalom egyik legfontosabb selyemfeldolgozó központja volt. Néhány elhivatott műhely ma is őrzi a XVIII. századi kézi selyemfonás és szövés finom mesterségét, különleges, hiteles emléktárgyakat alkotva.",
    "location": "Pancsova (Pančevo)"
  },
  "75": {
    "title": "Tarai erdőfürdő és Banjska Stena túra",
    "shortDescription": "A Balkán egyik leginkább feltöltő rövid túrája, ahol sűrű fenyőerdők nyílnak meg hirtelen a Drina-kanyon fölött.",
    "longDescription": "A Banjska Stena ösvény a ritka szerb luc (Picea omorika) ősi erdein vezet keresztül az ezer méter mély Drina-kanyon fölé. Könnyen járható, mégis lélegzetelállító alpesi léptékű séta, amely csendjével valódi feltöltődést nyújt.",
    "location": "Tara Nemzeti Park"
  },
  "76": {
    "title": "Nyugodt tutajozás a Drinán és folyóparti házak",
    "shortDescription": "Békés vízi kirándulás a smaragdzöld Drina kanyonjában, hideg hegyi vízzel és az ikonikus sziklára épült faházikóval.",
    "longDescription": "A Drina nyugodt szakaszain tett tutajozás az adrenalin helyett a kanyon békéjére összpontosít. Az útvonal érinti a világhírű, 1968 óta álló sziklaházat (Kućica na steni), a folyón felszolgált friss pisztrángos ebédek pedig különleges, nyugodt kikapcsolódást kínálnak.",
    "location": "Nyugat-Szerbia / Drina"
  },
  "77": {
    "title": "Durmitor-hegység és Fekete-tó kirándulás",
    "shortDescription": "Gleccsertavak, kellemes hegyi túrák és mészkőcsúcsok egy UNESCO-védett észak-montenegrói nemzeti parkban.",
    "longDescription": "A nyugat-szerbiai utazás természetes kiegészítése az UNESCO-védett Durmitor Nemzeti Park tizennyolc gleccsertavával – köztük a Fekete-tóval (Crno jezero) – és az 1940-ben elkészült monumentális Đurđevića Tara ívhíddal.",
    "location": "Észak-Montenegró"
  },
  "78": {
    "title": "Fruška Gora e-bike borutak",
    "shortDescription": "Könnyed elektromos kerékpározás erdei utakon és szőlőhegyeken át, kolostorokkal és családi borászatokkal összekötve.",
    "longDescription": "A Fruška Gora lankáin kanyargó e-bike útvonalak a tizenhat kolostort kötik össze Irig és a környék butikborászataival, ahol a híres fűszeres Bermet is megkóstolható. Tökéletes egyensúly a könnyed mozgás, a természet és a gasztronómia között.",
    "location": "Fruška Gora régió"
  },
  "79": {
    "title": "Privát Drina-regatta folyami élmény",
    "shortDescription": "Kuratált, nyugodt hajózás és tutajozás a smaragdzöld Drina-kanyonban, fürdőzéssel és folyami ebéddel.",
    "longDescription": "A nagy tömeges regattával szemben a privát fatutajok (splavok) csendes, bensőséges találkozást kínálnak a Drina mély kanyonjával, hideg folyami megállókkal és a vízen elkészített helyi fogásokkal.",
    "location": "Bajina Bašta / Drina"
  },
  "80": {
    "title": "Ada Ciganlija szabadtéri életstílus",
    "shortDescription": "Belgrád zöld szabadidőszigete a Száván: kerékpározás, kajakozás, SUP és erdei séták a városon belül.",
    "longDescription": "A „Belgrád tengerének” becézett, Kék Zászló minősítésű Ada Ciganlija félsziget hét kilométeres mesterséges tavával, erdei ösvényeivel és kerékpárútjaival azonnali, aktív városi kikapcsolódást kínál.",
    "location": "Belgrád"
  },
  "81": {
    "title": "Kablar Via Ferrata – könnyű sziklamászó kaland",
    "shortDescription": "Kezdők számára is elérhető, biztosított mászóút páratlan kilátással az Ovčar–Kablar-szoros kanyarulataira.",
    "longDescription": "A Kablar-hegy mészkőfalain kiépített via ferrata biztonságos, látványos függőleges élményt ad a Nyugati-Morava kanyarulatai és a szoros tíz középkori kolostora fölött, amely nagyszerűen kiegészíthető Ovčar Banja termálvizével.",
    "location": "Ovčar–Kablar-szoros"
  },
  "82": {
    "title": "Lovaglás a Zlatibor-fennsíkon",
    "shortDescription": "Kuratált lovastúrák hullámzó hegyi legelőkön, fenyőerdőkön és nyugodt falusi ösvényeken át.",
    "longDescription": "A 900–1100 méter magas Zlatibor-fennsík régi lovas hagyományokra épít. A központtól távolabb vezető hegyi ösvények a tiszta levegővel és a nyugat-szerbiai fenyvesekkel nyugodt, feltöltő élményt adnak.",
    "location": "Zlatibor régió"
  },
  "83": {
    "title": "Duna menti kerékpárszakaszok a Vaskapu-szorosban",
    "shortDescription": "Közepes nehézségű kerékpárútvonalak római emlékek, középkori várak és kilátópontok mentén Európa leghosszabb folyami szorosában.",
    "longDescription": "A Đerdap kerékpáros szakaszai a Duna mentén érintik a XIV. századi Galambóc várát és a 8000 éves Lepenski Vir lelőhelyet. A kevésbé zsúfolt szerbiai szakaszokon a folyó valódi ereje és a római–bizánci határvidék történelme minden kanyarban átélhető.",
    "location": "Duna-korridor / Kelet-Szerbia"
  },
  "84": {
    "title": "Naplementés kajakozás a Belgrádi Erőd alatt",
    "shortDescription": "Meditatív városi evezés a Száva és a Duna találkozásánál, vízről szemlélve az erőd falait és a főváros sziluettjét.",
    "longDescription": "A két nagy folyó találkozásánál, a Kalemegdan XVIII. századi falai és a kivilágított Győztes-emlékmű alatt evezve egészen új nézőpontból tárul fel Belgrád kétezer éves története.",
    "location": "Folyótorkolat, Belgrád"
  },
  "85": {
    "title": "Splavarenje Tarom – Rafting a Tara-folyón",
    "shortDescription": "Rafting és tutajozás Európa legmélyebb kanyonjában, fenyőerdők és kristálytiszta türkiz víz ölelésében.",
    "longDescription": "Az 1333 méter mély, UNESCO-védett Tara-kanyonban az egykori tutajos hagyomány (splavarenje) ma természetközeli vízi kalanddá nemesedett. A magas mészkőfalak és a tiszta hegyi víz teljes kiszakadást nyújt a mindennapokból.",
    "location": "Tara-kanyon régió"
  },
  "86": {
    "title": "Egészségcsomag: Vrnjačka Banja gyógyfürdő-regeneráció",
    "shortDescription": "Szerbia legfejlettebb gyógyfürdővárosa ásványvízforrásokkal, rehabilitációs orvoslással és klasszikus fürdőkultúrával.",
    "longDescription": "A Mihailo Obrenović fejedelem által 1868 óta elismert Vrnjačka Banja hét ásványvízforrását, endokrinológiai és anyagcsere-szakintézményeit, XIX. századi villáit és 60 hektáros parkját egyesíti egy nyugodt, szakmailag megalapozott regeneráló programban.",
    "location": "Közép-Szerbia"
  },
  "87": {
    "title": "Egészségcsomag: Belgrádi fogászat és Duna-parti pihenés",
    "shortDescription": "Magas színvonalú belgrádi fogászati ellátás, kiegészítve nyugodt Duna-parti regenerációval Grocka és Vinča térségében.",
    "longDescription": "A csomag Belgrád korszerű implantológiai klinikáinak ellátását kapcsolja össze csendes Duna-parti pihenéssel Grocka és a 8000 éves vinčai kultúra közelében, friss gyümölcsösökkel és könnyű dunai gasztronómiával.",
    "location": "Belgrád és Duna-part"
  },
  "88": {
    "title": "Egészségcsomag: Čigota Zlatibor anyagcsere-megújító program",
    "shortDescription": "Legendás, orvosilag felügyelt anyagcsere- és testsúlyprogram a tiszta levegőjű Zlatibor-fennsíkon.",
    "longDescription": "Az 1989 óta működő Čigota-program ezer méteres magasságban ötvözi az endokrinológiai felügyeletet, a hegyi mozgást és a kiegyensúlyozott mediterrán–balkáni étrendet az anyagcsere-egyensúly támogatásáért.",
    "location": "Zlatibor-hegység"
  },
  "89": {
    "title": "Egészségcsomag: Japán Head Spa és stresszoldó belgrádi program",
    "shortDescription": "Mély érzékszervi kikapcsolódás japán fejbőrkezelésekkel és célzott stresszoldással Belgrád szívében.",
    "longDescription": "A Vračar és Dorćol negyedekben elérhető program fejbőr-akupresszúrát, mikropárás kezeléseket, aromaterápiát és Száva-parti úszó szaunát egyesít, hogy a városközpont elhagyása nélkül adjon mély idegrendszeri pihenést.",
    "location": "Belgrád központ"
  },
  "91": {
    "title": "Egészségcsomag: Regeneratív esztétika Belgrádban és tarai erdei pihenés",
    "shortDescription": "Korszerű regeneratív bőrgyógyászati kezelések Belgrádban, amelyeket csendes magashegyi regeneráció követ a Tara Nemzeti Parkban.",
    "longDescription": "A program a belgrádi klinikai precizitást – például a PRP- és lézeres bőrkezeléseket – ötvözi a Tara-hegység fenyőerdeinek tiszta, nyugodt környezetével a teljes testi-lelki feltöltődés érdekében.",
    "location": "Belgrád és Tara Nemzeti Park"
  },
  "92": {
    "title": "Egészségcsomag: Prolom Banja lúgos gyógyvíz-kúra",
    "shortDescription": "Tudományosan elismert dél-szerbiai gyógyhely az anyagcsere és a veseműködés támogatására az egyedülálló Prolom vízzel.",
    "longDescription": "A Radan-hegység csendjében működő Prolom Banja pH 8,8-as, rendkívül lúgos gyógyvizére épülő hidroterápiás programja nyugodt, természetes környezetben segíti a belső regenerációt.",
    "location": "Dél-Szerbia"
  },
  "93": {
    "title": "Egészségcsomag: Apiterápia és kaptárlevegős erdei elvonulás",
    "shortDescription": "Hagyományos légúti belégzésterápia aktív méhkaptárak illóanyagaival vidéki birtokokon, erdei környezetben.",
    "longDescription": "A Fruška Gora és Nyugat-Szerbia vidéki gazdaságaiban működő apiterápiás faházakban a látogatók propolisszal és méhészeti aromákkal dúsított levegőt lélegeznek be, erdei sétákkal és tiszta vidéki táplálkozással kiegészítve.",
    "location": "Šumadija / Fruška Gora régió"
  }
}
$payload_4c_5$::jsonb;
  v_target_ids CONSTANT TEXT[] := ARRAY['1','10','11','12','13','14','15','16','17','18','19','20','21','22','23','24','25','26','27','29','3','30','31','32','33','34','35','36','37','38','39','4','40','41','42','43','44','45','46','47','48','49','5','50','51','52','54','55','56','57','58','59','6','60','61','62','63','64','65','66','67','68','69','7','70','71','72','74','75','76','77','78','79','8','80','81','82','83','84','85','86','87','88','89','9','91','92','93']::TEXT[];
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
  PERFORM pg_advisory_xact_lock(2026121510);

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
$wave4_4c_5_forward$;

COMMIT;
