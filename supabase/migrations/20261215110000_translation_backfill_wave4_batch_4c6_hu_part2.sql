-- =============================================================================
-- IDEMO — TRANSLATION BACKFILL WAVE 4, BATCH 4C-6: HUNGARIAN (HU) PART 2 — 88 RS RECOMMENDATIONS
-- Migration: 20261215110000_translation_backfill_wave4_batch_4c6_hu_part2.sql
--
-- Scope: 88 published explicit-RS recommendations × 4 core fields (352 fields), locale 'hu'.
-- Safeguards:
--   - Atomic (BEGIN ... COMMIT), pg_advisory_xact_lock(2026121511).
--   - Reuses shared private RLS-locked provenance table:
--       public.translation_backfill_wave4_backup_20261215 (batch_id = '4C-6').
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

DO $wave4_4c_6_forward$
DECLARE
  v_batch_id CONSTANT TEXT := '4C-6';
  v_locale CONSTANT TEXT := 'hu';
  v_payload CONSTANT JSONB := $payload_4c_6$
{
  "94": {
    "title": "Egészségcsomag: Szerbiai gyógyfürdő-körutazás",
    "shortDescription": "Átfogó gyógyfürdő- és regenerációs körutazás Szerbia legjelentősebb termálforrásai és történelmi fürdővárosai között.",
    "longDescription": "A tizennégy napos balneológiai és kulturális körutazás Vrnjačka Banja, Sokobanja és az oplenaci királyi birtok közelében fekvő Bukovička Banja gyógyforrásait fűzi egyetlen felépülési programba, összekapcsolva a fürdőkultúrát a helyi történelemmel és borászattal.",
    "location": "Több régió, Szerbia"
  },
  "95": {
    "title": "Egészségcsomag: Hosszú élet és lassú öregedés elvonulás – Fruška Gora",
    "shortDescription": "Tudományosan megalapozott elvonulás gyulladáscsökkentő táplálkozással, erdőfürdővel és kolostori csenddel a Fruška Gorán.",
    "longDescription": "A Fruška Gora békés lankáin zajló program az időszakos böjtöt, a tiszta pannon tanyasi alapanyagokat, az elektromos kerékpározást és a kolostori nyugalmat egyesíti a testi-lelki megújulásért.",
    "location": "Fruška Gora"
  },
  "96": {
    "title": "Belgrádi Táncfesztivál",
    "shortDescription": "A világ élvonalbeli kortárs táncegyütteseinek tavaszi találkozója Belgrádban, rangos színházi helyszíneken.",
    "longDescription": "A Belgrádi Táncfesztivál Európa egyik legfontosabb kortárs koreográfiai fórumává nőtte ki magát. A Nemzeti Színház és a Sava Centar színpadán bemutatott nemzetközi produkciók kifinomult tavaszi kulturális élményt kínálnak.",
    "location": "Belgrád"
  },
  "97": {
    "title": "Mikser Fesztivál",
    "shortDescription": "Városi design, építészet és fenntartható technológia találkozása a belgrádi Silosi ipari kulturális terében.",
    "longDescription": "Délkelet-Európa legnagyobb regionális design- és építészeti seregszemléje tervezőket, várostervezőket és kreatív műhelyeket hoz össze a Duna-parti gabonasilók közösségi tereiben.",
    "location": "Silosi, Belgrád"
  },
  "98": {
    "title": "Arsenal Fest",
    "shortDescription": "Különleges hangulatú zenei fesztivál Kragujevac XIX. századi vöröstéglás ipari műemlékegyüttesében.",
    "longDescription": "A kragujevaci Knežev Arsenal egykori katonai-ipari öntödéjének falai között megrendezett Arsenal Fest rock- és elektronikus zenei fellépőkkel, látványos fényinstallációkkal és egyedülálló ipari akusztikával várja a látogatókat.",
    "location": "Kragujevac, Közép-Szerbia"
  },
  "99": {
    "title": "EXIT Fesztivál",
    "shortDescription": "Szerbia világhírű zenei fesztiválja a Duna fölé magasodó, XVII. századi Péterváradi vár bástyái között.",
    "longDescription": "A többszörösen díjazott EXIT Fesztivál az újvidéki Péterváradi vár egyedülálló akusztikájú udvaraiban és árkaiban zajlik; a Dance Arena a világ egyik legismertebb elektronikus zenei színpada, Belgrádtól alig 35 percnyi Soko gyorsvonatútra.",
    "location": "Újvidék / Pétervárad"
  },
  "100": {
    "title": "Lovefest",
    "shortDescription": "Nyári elektronikus zenei fesztivál Vrnjačka Banja termálparkjának ősfái és tavai ölelésében.",
    "longDescription": "A Lovefest különleges egyensúlyt teremt az éjszakai elektronikus zenei koncertek és a nappali vrnjačka banjai gyógyfürdős pihenés között a fürdőváros árnyas parkjaiban.",
    "location": "Vrnjačka Banja"
  },
  "101": {
    "title": "Nišville Jazz Fesztivál",
    "shortDescription": "Nemzetközi dzsesszkoncertek, dél-szerbiai gasztronómia és helyi borok az oszmán kori Niši erőd falai között.",
    "longDescription": "A Niši erőd ősi kőbástyái között megrendezett Nišville Jazz Fesztivál világszínvonalú zenészeket és a dél-szerbiai konyha meleg vendégszeretetét egyesíti hangulatos nyári estékben.",
    "location": "Niši erőd"
  },
  "102": {
    "title": "Belgrádi Sörfesztivál (Beer Fest)",
    "shortDescription": "Hatalmas szabadtéri Duna-parti fesztivál az Ušće parkban hazai kézműves sörökkel, koncertekkel és helyi street fooddal.",
    "longDescription": "A Száva és a Duna találkozásánál, a kivilágított Belgrádi Erőddel szemben megrendezett Beer Fest Délkelet-Európa egyik legnagyobb nyári szabadtéri találkozója.",
    "location": "Ušće torkolat, Belgrád"
  },
  "103": {
    "title": "Kelet-Szerbia vad karsztvilága (Lazarev-kanyon és Zlot-barlangok)",
    "shortDescription": "Fedezze fel Kelet-Szerbia legmélyebb és leghosszabb szurdokát, a Lazarev-kanyont és a Zlot-barlangok impozáns cseppkőcsarnokait.",
    "longDescription": "A Kučaj-hegység keleti lábánál húzódó Lazarev-kanyon függőleges mészkőfalai ritka harmadkori növény- és állatvilágot őriznek. A közeli Zlot-barlangokkal – különösen az őskori emberelőd-leleteiről, barlangimedve-maradványairól és érintetlen cseppkőtermeiről híres Lazareva Pećinával – együtt felejthetetlen bepillantást nyújt Szerbia vad karsztvidékébe.",
    "location": "Bor közelében"
  },
  "104": {
    "title": "A kőkapukon át (Vratna természetes kőhidak)",
    "shortDescription": "Csodálja meg a Vratna-patak által vájt, Európa legmagasabb természetes mészkőhídjai közé tartozó monumentális kőkapukat egy békés erdei völgyben.",
    "longDescription": "A Negotin közelében, a XIV. századi Vratna kolostor szomszédságában emelkedő három hatalmas természetes kőhíd – a Nagy-, Kis- és Száraz-kapu – akár 34 méter magasra is nyúlik, csendes erdei ösvényen megközelíthető lenyűgöző geológiai emlék.",
    "location": "Negotin közelében"
  },
  "105": {
    "title": "A rejtett kanyonút (Jerma-szoros)",
    "shortDescription": "Látványos autós és gyalogos útvonal a Jerma folyó szűk sziklafalai között, eldugott középkori kolostorokhoz vezetve.",
    "longDescription": "A Vlaška és a Greben hegységek mészkőtömbjeit kettévágó Jerma-szoros a Balkán egyik legkeskenyebb és legdrámaibb szurdoka, amely egykor kisvasút útvonala volt, mélyén pedig a XIV. századi freskóiról híres Poganovo kolostort rejti.",
    "location": "Dimitrovgrad közelében"
  },
  "106": {
    "title": "Szerbia rétegzett kanyonja (Rosomača-szoros)",
    "shortDescription": "A „Stara Planina Coloradója”: egymásra rakott palacsintákra emlékeztető, rétegzett mészkőfalak és kristálytiszta hegyi medencék mentén vezető séta.",
    "longDescription": "A helyiek által Rosomački Lonci néven ismert szurdok párhuzamos kőzetrétegei és a hideg hegyi patak által kivájt kerek üstök a Balkán-hegység egyik legkülönlegesebb és legfotogénebb geológiai látványosságát alkotják.",
    "location": "Stara Planina"
  },
  "107": {
    "title": "A türkiz forrás útja (Krupaj-forrás és Homolje)",
    "shortDescription": "Karsztbarlangból feltörő, mélytürkiz vizű ökológiai oázis Kelet-Szerbiában, árnyas erdei sétával és mészkősziklákkal.",
    "longDescription": "A kelet-szerbiai Homolje vidékén megbújó Krupaj-forrás mély, vízzel telt karsztbarlangból tör a felszínre, smaragd és türkiz medencéket formálva sűrű lombsátor alatt – a szerb természet egyik legvarázslatosabb csendes helyszíne.",
    "location": "Homolje régió"
  },
  "108": {
    "title": "A tiszta folyó menedéke (Gradac-szurdok)",
    "shortDescription": "Séta Dél-Európa egyik legtisztább karsztfolyója mentén Valjevo közelében: tiszta vízmedencék, régi vízimalmok és rejtett barlangok.",
    "longDescription": "A mély karsztforrásokból táplálkozó Gradac folyó szurdoka védett ökológiai folyosó, amely vidráknak és vadon élő pisztrángoknak ad otthont. A látogatók a part menti ösvényen sétálhatnak, régi vízimalmok mellett friss pisztrángot kóstolhatnak, és ősi remete-barlangokat fedezhetnek fel.",
    "location": "Valjevo"
  },
  "109": {
    "title": "Két hegy között (Aktív nap az Ovčar–Kablar-szorosban)",
    "shortDescription": "Tartalmas szabadtéri nap a „szerb Athosz-hegy” szorosában, látványos folyókanyarulatok feletti túrázással és erdei kolostorokkal.",
    "longDescription": "A Nyugati-Morava által az Ovčar és a Kablar csúcsai közé vájt szoros tíz középkori kolostorával ötvözi az érintetlen természetet és a szellemi örökséget. A kanyargó ösvények friss hegyi levegőt, ásványvízforrásokat és történelmi kőépítészetet kínálnak.",
    "location": "Čačak közelében"
  },
  "110": {
    "title": "A kanyarulatok fölött (Kablar-kilátó élmény)",
    "shortDescription": "Lépjen ki a Kablar-hegy csúcsán épült üvegkilátóra, ahonnan lélegzetelállító madártávlati kép nyílik a Nyugati-Morava kanyarulataira.",
    "longDescription": "A közel 890 méter magasan elhelyezkedő Kablar-kilátó új üvegplatformja biztonságos, mégis izgalmas rálátást biztosít a szoros falaira és Közép-Szerbia zöldellő dombjaira.",
    "location": "Čačak közelében"
  },
  "112": {
    "title": "Szerbia váratlan dombjai (Zagajička-dombok)",
    "shortDescription": "Sétáljon a Delibláti-homokpuszta hullámzó, smaragdzöld fűvel borított egykori homokdűnéi között, teljes csendben.",
    "longDescription": "Európa legnagyobb kontinentális homokvidéke, a Delibláti-homokpuszta peremén fekvő Zagajička Brda dombjai zöld hullámokként rajzolódnak ki a tájban, kivételes kilátással a Dunára, a Versec-hegységre és Dél-Bánátra.",
    "location": "Delibláti-homokpuszta"
  },
  "113": {
    "title": "Reggel a madarak között (Carska Bara)",
    "shortDescription": "Látványos vajdasági vizes rezervátum több száz vonuló madárfajjal: csendes csónakázás és fotózás tavirózsák között.",
    "longDescription": "A Béga mentén elterülő Carska Bara több mint 250 madárfaj – köztük ritka gémek és kárókatonák – nemzetközileg védett Ramsari élőhelye. A fűzfagalerik alatt suhanó csónakok békés madármegfigyelést és valódi csendet ajándékoznak.",
    "location": "Nagybecskerek közelében"
  },
  "114": {
    "title": "A Belgrád melletti ártér (Obedska Bara)",
    "shortDescription": "Európa egyik legrégebbi védett természetvédelmi területe, alig egy órára Belgrádtól: békés holtág tölgyerdőkkel, madarakkal és tavirózsákkal.",
    "longDescription": "A Száva mentén fekvő, először 1874-ben védelem alá helyezett Obedska Bara ősi tölgyesei és holtágrendszere ideális, rövid ökológiai kikapcsolódást kínál a főváros közelében.",
    "location": "Pećinci közelében"
  },
  "115": {
    "title": "Az Ibar fölötti erőd (Maglič tájélmény)",
    "shortDescription": "Fedezze fel a XIII. századi Maglič várának sziklagerincre épült romjait a kanyargó Ibar folyó fölött.",
    "longDescription": "A három oldalról az Ibar folyóval ölelt, meredek sziklán álló Maglič vára egykor kolostorokat és kereskedelmi utakat védett. A felkapaszkodás jutalma a völgyre és a környező vad hegycsúcsokra nyíló panoráma.",
    "location": "Ibar-völgy"
  },
  "117": {
    "title": "Kelet-szerbiai felfedező hétvége",
    "shortDescription": "Több állomásos természeti körút Kelet-Szerbia sűrű erdein, mészkőszikláin és bővizű karsztforrásain át.",
    "longDescription": "Ez az autós útvonal Kelet-Szerbia leglátványosabb természeti értékeit – a Krupaj-forrást, a Ždrelo-szorost és a Veliki Buk vízesést – köti össze ősi vlach hagyományokkal, homoljei mézzel és hegyi juhsajttal.",
    "location": "Kelet-Szerbia"
  },
  "118": {
    "title": "Bács elfeledett vára (Bácsi vár és kultúrtáj)",
    "shortDescription": "Fedezze fel a Vajdaság legjelentősebb XIV. századi téglavárának maradványait a történelmi síkság közepén.",
    "longDescription": "A Mostonga egykori szigetére épült bácsi vár a vajdasági síkság legjobb állapotban fennmaradt középkori erődítménye, amely magyar királyok, oszmán őrségek és ferences szerzetesek emlékeit őrzi.",
    "location": "Bács (Bač)"
  },
  "119": {
    "title": "Ahol birodalmak találkoztak a Dunánál (Fetislam erőd és Kladovo)",
    "shortDescription": "Monumentális XVI. századi oszmán erőd a Duna partján Kladovóban, hadtörténeti örökséggel és nyugodt folyami panorámával.",
    "longDescription": "A közelmúltban helyreállított Fetislam erőd belső és külső bástyái a Duna menti oszmán–Habsburg határvidék történetét idézik fel, Kladovo békés folyóparti hangulatával kiegészítve.",
    "location": "Kladovo"
  },
  "120": {
    "title": "Duna-parti délután Belgrádon túl (Szendrői vár)",
    "shortDescription": "Fedezze fel a XV. századi Szendrői várat, Európa egyik legnagyobb síkvidéki erődítményét naplementekor a Duna partján.",
    "longDescription": "Brankovics György despota építtette Szendrő hatalmas, huszonöt tornyos háromszög alakú várát a Jezava és a Duna találkozásánál a középkori Szerbia utolsó fővárosaként; folyópartja ma békés esti séták kedvelt helyszíne.",
    "location": "Szendrő (Smederevo)"
  },
  "123": {
    "title": "Ahol Szerbia a Kelettel találkozik (Novi Pazar kulturális út)",
    "shortDescription": "Merüljön el egy élénk történelmi városban, ahol oszmán mecsetek, nyüzsgő bazár, régi hamam és páratlan helyi konyha vár.",
    "longDescription": "Novi Pazar egyedülálló kulturális találkozópont, ahol az Altun-Alem mecset és az óvárosi bazár középkori ortodox emlékek szomszédságában él tovább, híres mantijével, ćevapival és élő kézművességgel.",
    "location": "Novi Pazar"
  },
  "124": {
    "title": "Szerbia szecessziós északa (Szabadka építészete és a Zsinagóga)",
    "shortDescription": "Építészeti séta Szabadka színpompás magyar szecessziós homlokzatai és gyönyörűen felújított Zsinagógája mentén.",
    "longDescription": "Szabadka a magyar szecesszió páratlan kincsesháza: a Városháza, a Raichle-palota és Európa egyik legszebb szecessziós zsinagógája kézzel festett Zsolnay-kerámiáival varázsolja el a látogatót.",
    "location": "Szabadka (Subotica)"
  },
  "125": {
    "title": "Királyi Szerbia fél napban (Oplenac és a Királyi Pincészet)",
    "shortDescription": "Látogassa meg a Karađorđević-dinasztia fehér márvány mauzóleumát Topolában a világ egyik leglenyűgözőbb mozaikbelsőjével.",
    "longDescription": "Az Oplenac domb tetején álló Szent György-templom belső terét 40 millió, 15 000 árnyalatú mozaikdarab díszíti, amelyek Szerbia legszebb középkori kolostori freskóit adják vissza. A látogatást az 1930-ban alapított Királyi Pincészet egészíti ki Šumadija napsütötte dombjai között.",
    "location": "Topola"
  },
  "126": {
    "title": "Niš az emberein keresztül",
    "shortDescription": "Történetmesélő kulturális útvonal Dél-Szerbia legnagyobb városának rétegzett múltján át a római császári kortól a modern emlékezetig.",
    "longDescription": "Ez a vezetett útvonal Niš élő emlékezetét tárja fel: Nagy Konstantin császár Mediana palotájától az 1809-ben emelt megrendítő Koponyatoronyig (Ćele Kula) és a Niši erődig, déli vendégszeretettel ötvözve.",
    "location": "Niš"
  },
  "127": {
    "title": "A Duna ősi határvonala (Római örökség útja)",
    "shortDescription": "Kövesse a Római Birodalom egykori dunai határát Viminacium romjaitól Traianus hídjának és táblájának emlékéig.",
    "longDescription": "A felső-moesiai római főváros, Viminacium feltárt sírkamrái, rekonstruált villái és őskori mamutleletei után az útvonal a Duna mentén a sziklába vésett Tabula Traiana emléktábláig vezet.",
    "location": "Duna-völgy"
  },
  "129": {
    "title": "Szerbia a tömegek előtt",
    "shortDescription": "Gondosan válogatott középkori örökségi útvonal kevésbé ismert, csendes várromokhoz és művészeti kincsekhez.",
    "longDescription": "A fősodortól távol eső helyszíneket – köztük Soko Grad sziklavárának romjait és a világhírű Fehér Angyal freskót őrző Mileševa kolostort – felkereső útvonal csendet és hamisítatlan történelmi találkozást kínál.",
    "location": "Közép- és Dél-Szerbia"
  },
  "130": {
    "title": "A jugoszláv Belgrád építészete (Modernista útvonal)",
    "shortDescription": "Fedezze fel Új-Belgrád és a belváros merész betonépítészetét a szocialista modernizmus és brutalizmus ikonikus épületein keresztül.",
    "longDescription": "Új-Belgrád a XX. század közepi városépítészet szabadtéri múzeuma: a Genex-torony (Nyugati Városkapu), a Szerbia Palota (SIV) és a Sava Centar markánsan mutatja be a korszak építészeti vízióját.",
    "location": "Belgrád"
  },
  "131": {
    "title": "A város, amely felépítette a modern Szerbiát (Kragujevac)",
    "shortDescription": "Ismerje meg Kragujevac rétegzett történetét a XIX. századi téglagyáraktól a XX. századi emlékpark modernista szobraiig.",
    "longDescription": "Szerbia első ipari központjában a XIX. századi vöröstéglás Knežev Arsenal ipari öröksége és a Šumarice Emlékpark megrendítő, modernista „Megszakított röptű” emlékműve együtt mesél a város múltjáról.",
    "location": "Kragujevac"
  },
  "133": {
    "title": "A másik kőpincefalu (Rogljevo)",
    "shortDescription": "Rogljevo hiteles, megőrzött mészkő borospincéi csendesebb, bensőségesebb borkóstolási élményt nyújtanak Rajac mellett.",
    "longDescription": "A több mint 150 kőpincéből álló Rogljevske Pimnice kis családi pincészeteiben a vendégek közvetlenül a borászokkal beszélgetve kóstolhatják a vidék borait és házi finomságait.",
    "location": "Rogljevo falu"
  },
  "134": {
    "title": "Bor a kolostor falai mögött (Bukovo kolostor pincészete)",
    "shortDescription": "Kóstoljon elegáns kolostori borokat a történelmi Bukovo kolostor békés udvarában Negotin közelében.",
    "longDescription": "A Bukovo kolostor szerzetesei évszázados szőlészeti hagyományt őrizve élesztették újjá a ritka, illatos fekete tamjanikát, amelynek kóstolása a kolostor csendes kertjében különleges élmény.",
    "location": "Negotin közelében"
  },
  "135": {
    "title": "Bermet-délután Karlócán (Sremski Karlovci)",
    "shortDescription": "Kóstolja meg a több mint húsz fűszernövénnyel érlelt hagyományos Bermet bort Sremski Karlovci barokk pincéiben.",
    "longDescription": "A vajdasági borkultúra szívében, a Duna-parti Sremski Karlovci családi pincészeteiben évszázados receptek és helyi legendák kísérik a mély aromájú, édes-fűszeres Bermet desszertbor kóstolását.",
    "location": "Sremski Karlovci"
  },
  "136": {
    "title": "A Fruška Gora őshonos szőlőfajtái (Kisborászatok útja)",
    "shortDescription": "Kuratált borkóstoló túra családi butikborászatokhoz, amelyek olyan helyi fajtákra szakosodnak, mint a Grašac és a Sila.",
    "longDescription": "A nagyüzemi pincészetektől távol a Fruška Gora kis családi borászai mutatják be az ősi fehér Grašac újjászületését és a Duna mikroklímájában érlelődő modern házasításokat, házi kenyérrel és naplementés szőlősétával.",
    "location": "Fruška Gora lejtői"
  },
  "137": {
    "title": "A Tamjanika illata (Župa borvidék)",
    "shortDescription": "Merüljön el a Tamjanika történelmi hazájában, Župában: illatos fehérborok és karakteres Prokupac vörösborok közvetlenül a pincéknél.",
    "longDescription": "A napsütötte dombok övezte Župa medence az illatos, bodzás-kakukkfüves jegyeket hordozó Tamjanika és az erőteljes Prokupac otthona, generációk óta működő családi borospincékkel.",
    "location": "Aleksandrovac (Župa)"
  },
  "138": {
    "title": "A Prokupac visszatérése (Toplica borút)",
    "shortDescription": "Fedezze fel Toplicát, a feltörekvő déli borvidéket, amely Szerbia zászlóshajó őshonos vörös fajtájára, a Prokupacra épít.",
    "longDescription": "Toplica karakteres éghajlata és vulkanikus talaja mély, gazdag szerkezetű vörösborokat ad. A családi pincészetek kóstolói a Prokupac újjászületését és a dél-szerbiai táj hiteles ízeit mutatják be.",
    "location": "Toplica-völgy"
  },
  "139": {
    "title": "A vörösbe öltöző falu (Donja Lokošnica)",
    "shortDescription": "Látványos őszi hagyomány Leskovac közelében, amikor a falu szinte minden házfalát szárított pirospaprika-füzérek borítják be.",
    "longDescription": "A fűszerpaprika fővárosaként ismert Donja Lokošnicában minden ősszel kézzel fűzik fel az őshonos nizača paprikák millióit, mélyvörösbe öltöztetve a házak homlokzatát – lenyűgöző látvány és élő vidéki hagyomány.",
    "location": "Leskovac közelében"
  },
  "140": {
    "title": "Pirot az asztalnál (Gasztronómiai és kézműves út)",
    "shortDescription": "Ízlelje meg Délkelet-Szerbia egyedi konyháját a préselt peglana kolbásztól a hegyi sajtokig, kézi piroti kilimszövéssel összekötve.",
    "longDescription": "A Stara Planina lábánál fekvő Pirotban helyi termelők asztalánál kóstolható a kézzel lapított peglana kolbász és a hegyi sajt, amelyet a nemzedékről nemzedékre öröklődő piroti kilim szövőműhelyek látogatása tesz teljessé.",
    "location": "Pirot"
  },
  "141": {
    "title": "Reggeli a Pešter-fennsíkon (Sjenicai hegyi gasztronómia)",
    "shortDescription": "Kiados, hiteles hegyi reggeli Szerbia hűvös fennsíkján: sjenicai juhsajt, friss kajmak és sač alatt sült hajdinapite.",
    "longDescription": "A tágas legelőiről ismert Pešter-fennsík gazdaságaiban a látogatók földrajzi oltalommal védett sjenicai sajtot, friss kajmakot és parázson sült hajdinás pitét kóstolhatnak a pásztorkultúra vendégszeretetében.",
    "location": "Pešter-fennsík"
  },
  "142": {
    "title": "Földből és tűzből (Zlakusa fazekasság és lassú főzés)",
    "shortDescription": "Ismerje meg Zlakusa évszázados fazekashagyományát, majd kóstolja meg a helyi agyagedényekben órákon át főtt hagyományos fogásokat.",
    "longDescription": "Az UNESCO-listás zlakusai fazekasok agyag és őrölt kalcit keverékéből készítenek rendkívül tartós tűzálló edényeket; a műhelylátogatást a bennük több mint hat órán át főtt húsok és káposztaételek koronázzák meg.",
    "location": "Zlakusa falu"
  },
  "143": {
    "title": "Belgrád egy építész szemével (Design és modernizmus útvonal)",
    "shortDescription": "Kuratált városi séta Belgrád építészeti fejlődésén át a szecessziós részletektől a brutalista tömbökig és kortárs galériákig.",
    "longDescription": "A megszokott városnézéstől eltérve ez a séta Belgrád építészeti rétegeit olvassa végig a belvárosi szecessziós épületektől a háború utáni modern terekig és az élő kortárs galériákig.",
    "location": "Belgrád"
  },
  "144": {
    "title": "Szabadka alkonyat után",
    "shortDescription": "Csodálja meg Szabadka megvilágított szecessziós remekműveit az esti fényekben, nyugodt, kifinomult vacsorával zárva.",
    "longDescription": "Naplemente után a Városháza, a Zsinagóga és a szecessziós paloták meleg díszkivilágításban ragyognak fel, bensőséges esti sétát kínálva egy pohár helyi bor és egy nyugodt északi vacsora előtt.",
    "location": "Szabadka"
  },
  "145": {
    "title": "Szoros, víz és termálpihenés (Ovčar Banja)",
    "shortDescription": "Nyugodt, gyógyító nap az Ovčar–Kablar-szoros zöld szívében, enyhe túrázással és 38 °C-os termálfürdővel.",
    "longDescription": "A szoros közepén megbújó Ovčar Banja már a római korban ismert termálforrásaival kínál békés felüdülést a Nyugati-Morava menti séták és a környező kolostorok csendje után.",
    "location": "Ovčar Banja"
  },
  "146": {
    "title": "Hétvége a zaj fölött (Lukovska Banja hegyi termálfürdő)",
    "shortDescription": "Pihenjen Szerbia legmagasabban fekvő, 681 méteres termálüdülőhelyén a Kopaonik lejtőin, tiszta hegyi levegőben.",
    "longDescription": "A fenyőerdők ölelésében fekvő Lukovska Banja akár 56 °C-os termálforrásai télen is szabadtéri fürdőzést tesznek lehetővé, békés hegyi sétákkal és magashegyi nyugalommal.",
    "location": "Kopaonik lejtői"
  },
  "147": {
    "title": "Dél-Szerbia lassú tempóban (Prolom Banja és környéke)",
    "shortDescription": "Csendes wellness-menedék a híres, erősen lúgos Prolom ásványvízzel és békés sétákkal ősi vulkáni sziklák között.",
    "longDescription": "A Radan-hegység zöld dombjai között fekvő Prolom Banja tiszta, alacsony ásványianyag-tartalmú gyógyvizét, erdei ösvényeit és kőtemplomait a közeli Đavolja Varoš meglátogatásával egyesíti.",
    "location": "Dél-Szerbia"
  },
  "148": {
    "title": "Az Ezüst-tó és Ráma vára (Srebrno jezero & Ram)",
    "shortDescription": "Festői Duna-parti kikapcsolódás a meredek sziklafalon álló XV. századi Ráma várával és felejthetetlen naplementékkel.",
    "longDescription": "Ott, ahol a Duna a legszélesebb Szerbiában, az Ezüst-tó nyugalma és a gondosan helyreállított Ráma vára egyesíti a középkori hadtörténetet a békés vízparti vacsorák hangulatával.",
    "location": "Veliko Gradište és Ram"
  },
  "149": {
    "title": "Belgrádi Kortárs Művészeti Múzeum",
    "shortDescription": "Belgrád legfontosabb XX–XXI. századi jugoszláv és szerb modern művészeti múzeuma egy 1965-ös modernista ikonban az Ušće parkban.",
    "longDescription": "Az Ivanka Raspopović és Ivan Antić tervezte, 1965-ben megnyílt múzeum (MSUB) a jugoszláv modernizmus remekműve. A Száva és a Duna találkozásánál álló hat összekapcsolt kristálykocka több mint 8000 avantgárd, szürrealista és konceptuális alkotást őriz 1900-tól napjainkig.",
    "location": "Ušće park, Belgrád"
  },
  "150": {
    "title": "Ljubica fejedelemasszony konakja",
    "shortDescription": "Hiteles XIX. századi fejedelmi rezidencia a történelmi Kosančićev Venac negyedben, balkáni–oszmán és közép-európai stílusjegyekkel.",
    "longDescription": "Az 1829–1831 között Miloš Obrenović fejedelem által építtetett palota a belgrádi építészet fordulópontja: a hagyományos balkáni–oszmán divanhanát klasszicista és biedermeier belső terekkel ötvözi, ma a Belgrádi Városi Múzeum korabeli bútorgyűjteményével.",
    "location": "Kosančićev Venac, Belgrád"
  },
  "151": {
    "title": "Nebojša-torony",
    "shortDescription": "Monumentális XV. századi ágyútorony a Belgrádi Erőd lábánál, amely egykor a dunai vízikaput védte, ma pedig multimédiás kiállításnak ad otthont.",
    "longDescription": "A Mátyás király idején, 1460 körül emelt nyolcszögletű, négyemeletes kőtorony a Belgrádi Erőd Alsóvárosának legépebben fennmaradt középkori védműve. Később oszmán börtönként szolgált – itt végezték ki 1798-ban Rigas Feraios görög szabadsághőst –, ma négy szinten mutatja be a dunai végvárak és a balkáni szabadságtörekvések történetét.",
    "location": "Alsóváros, Belgrádi Erőd"
  },
  "152": {
    "title": "Matica Srpska Galéria",
    "shortDescription": "Újvidék kulturális kincsesháza három évszázad szerb képzőművészetével a posztbizánci ikonoktól a XX. századi modernizmusig.",
    "longDescription": "A Matica Srpska 1826-ban Pesten alakult a szerb nép legrégebbi kulturális és tudományos intézményeként; képzőművészeti galériája 1847-ben jött létre, és 1864-ben költözött Újvidékre. A Trg Galerija elegáns klasszicista épülete több mint 10 000 művet őriz – köztük Uroš Predić és Paja Jovanović remekműveit –, tapintható állomásokkal és gazdag múzeumpedagógiával.",
    "location": "Trg Galerija, Újvidék"
  },
  "153": {
    "title": "Bajrakli-mecset",
    "shortDescription": "Belgrád egyetlen fennmaradt történelmi oszmán mecsete 1575 körülről a régi Dorćol negyedben, hiteles kőépítészettel.",
    "longDescription": "Az 1575 táján épült Bajrakli-mecset az egyetlen ma is működő történelmi mecset az egykor Belgrádban állt több mint kétszáz közül. A Gospodar Jevremova utcában álló egykupolás kőépület onnan kapta a „Zászlós mecset” nevet, hogy itt vonták fel a város többi mecsetének imaidejét jelző zászlót.",
    "location": "Dorćol, Belgrád"
  },
  "154": {
    "title": "A Niši Nemzeti Múzeum Régészeti Csarnoka",
    "shortDescription": "Tömör, tartalmas régészeti kincsesház Niš központjában az ókori Naissus és Mediana kiemelkedő római császári leleteivel.",
    "longDescription": "Niš központjában, a Nikole Pašića utca 59. szám alatt található a Régészeti Csarnok, amely az újkőkortól a középkorig mutatja be a térség örökségét. Kiemelkednek az ókori Naissusból és a Mediana császári villából származó márványszobrok, római bronzsisakok, aranyékszerek és Nagy Konstantin korabeli pénzérmék.",
    "location": "Niš központ"
  },
  "155": {
    "title": "Majkin Salaš (Palics / Szabadka)",
    "shortDescription": "Klasszikus észak-bácskai tanya a Palicsi-tó közelében lassan főtt vajdasági fogásokkal, házi pálinkával, tamburazenével és gyümölcsösökkel.",
    "longDescription": "A Palics közelében elterülő, vályogból és fából épült Majkin Salaš hitelesen őrzi a hagyományos bácskai tanyavilág hangulatát: cserépedényben főtt pörkölttel, halászlével, házi kenyérrel, mákos rétessel és élő tamburazenével várja a vendégeket.",
    "location": "Palics / Szabadka"
  },
  "156": {
    "title": "Perkov Salaš (Neradin, Fruška Gora)",
    "shortDescription": "Meghitt családi etnotanya a Fruška Gora déli lábánál, öröklött receptekkel, házi lekvárokkal és szívélyes szerémségi vendéglátással.",
    "longDescription": "A Neradin faluban, szőlők és szilvások között megbújó Perkov Salaš a Šević család gondozásában őrzi a százéves szerszámokat, kézi szőtteseket és a nyílt tűzhelyen készült szerémségi fogásokat, bodzaszörppel és Bermet borral.",
    "location": "Neradin, Fruška Gora"
  },
  "157": {
    "title": "Sunčana Reka etnokomplexum (Drina)",
    "shortDescription": "Folyóparti pihenőhely a smaragdzöld Drina partján friss pisztránggal, sač alatt sült báránnyal és podrinjei vendégszeretettel.",
    "longDescription": "A Banja Koviljača és a Gučevo-hegy között, közvetlenül a Drina partján kőből, fából és téglából épült Sunčana Reka teraszain friss drina-i pisztráng, harang alatt sült bárány, házi proja és kajmak várja a vendégeket.",
    "location": "Banja Koviljača / Drina"
  },
  "158": {
    "title": "Moravski Konaci (Velika Plana)",
    "shortDescription": "Helyreállított XIX. századi moravai faházas falu egy közép-szerbiai tó partján, šumadijai sültekkel és helyi borokkal.",
    "longDescription": "A Nagy-Morava völgyében található Moravski Konaci hagyományos faházaival, fatemplomával, vízimalmával és tóparti éttermével igazi šumadijai ízeket – cserépedényben főtt lakodalmas káposztát, borjúlevest és friss pogácsát – kínál.",
    "location": "Velika Plana"
  },
  "159": {
    "title": "Katai Tanya (Kishegyes / Mali Iđoš)",
    "shortDescription": "Élő, sokszínű etnotanya Bácska szívében magyar és szerb falusi hagyományokkal, kemencés pékséggel és lovas kocsikázással.",
    "longDescription": "A kishegyesi Katai Tanya Közép-Vajdaság közös magyar és szerb gasztronómiai örökségét élteti: fával fűtött kemencés pékséggel, házi pogácsával, pörkölttel, gyümölcslekvárokkal és saját gyümölcsösből készült pálinkákkal.",
    "location": "Kishegyes (Mali Iđoš)"
  },
  "160": {
    "title": "Srna etnofalu (Stara Planina)",
    "shortDescription": "Nyugodt hegyi menedék a Stara Planina lábánál kelet-szerbiai konyhával, piroti sajtokkal és erdei gyógynövényekkel.",
    "longDescription": "A Knjaževac melletti Inovo faluban kőből és fából épült etnofalu tiszta hegyi levegőn kínálja a térség különlegességeit: stara planinai bárányt, peglana kolbászt, hegyi sajtot, belmužt és erdei bogyós likőröket.",
    "location": "Inovo, Knjaževac / Stara Planina"
  },
  "161": {
    "title": "Babina Reka etnobirtok (Lazarevac)",
    "shortDescription": "Patakok, kőhidak és tölgyerdők ölelte nyugodt oázis Šumadija peremén, lassan készült vidéki ételekkel és művészi hangulattal.",
    "longDescription": "Belgrádtól mintegy 60 km-re délre, kőházak, fahidak, tavacskák és helyi művészek szoborkertje között kínál Babina Reka šumadijai sülteket, házi sajtos pitét, aludttejet, grillezett pisztrángot és birspálinkát.",
    "location": "Trbušnica, Lazarevac"
  },
  "162": {
    "title": "Vrdnička Kula etnofalu (Fruška Gora)",
    "shortDescription": "Kifinomult erdei etnoüdülő sűrű fenyvesekben a középkori Vrdnik-torony alatt, minőségi szerémségi konyhával és borokkal.",
    "longDescription": "A Fruška Gora Nemzeti Parkban, a történelmi Vrdnik-torony lábánál a hagyományos szerémségi építészet modern kényelemmel találkozik: panorámás étterme vadragut, sülteket, kézműves sajtokat és Bermet borokat kínál.",
    "location": "Vrdnik, Fruška Gora"
  },
  "163": {
    "title": "Zornića Kuća (Baćevac, Barajevo)",
    "shortDescription": "Környezettudatos šumadijai etnobirtok mindössze 35 km-re Belgrádtól, fatüzelésű kemencével és dombvidéki panorámával.",
    "longDescription": "A Barajevo melletti Baćevacban működő díjnyertes birtok a hagyományos šumadijai faépítészetet ökológiai gazdálkodással, nyitott kemencével, lovardával és bőséges vidéki konyhával – proja, kajmak, sač alatt sült borjú – ötvözi.",
    "location": "Baćevac, Barajevo"
  },
  "164": {
    "title": "Gostoljublje falusi gazdaság (Mionica / Maljen)",
    "shortDescription": "Hagyományos nyugat-szerbiai gazdaság a Maljen-hegység lábánál, cserépedényes kačamakról, házi kajmakról és szilvásairól híres.",
    "longDescription": "A Kosjerić közelében fekvő Mionica faluban a Vujić család hagyományos fa vajatjaiban várja a vendégeket frissen köpült kajmakkal, meleg gibanicával, savanyú tejes kačamakkal, báránnyal és házi szilvapálinkával.",
    "location": "Mionica / Kosjerić, Maljen"
  },
  "F1-01": {
    "title": "Rtanj piramiscsúcs túra (Šiljak)",
    "shortDescription": "Mássza meg a Rtanj-hegy jellegzetes mészkőpiramisát, a Šiljakot: 360 fokos kelet-szerbiai panoráma, gyógynövények és helyi legendák.",
    "longDescription": "A Rtanj majdnem szabályos piramis alakú csúcsa, a Šiljak (1565 m) déli ösvénye sűrű bükkösökön át vezet ki a nyílt mészkőgerincre, ahonnan belátható a Timok-vidék, miközben vadon nő a híres rtanj-i hegyi tea (Satureja montana).",
    "location": "Boljevac / Rtanj"
  },
  "F1-02": {
    "title": "Midžor magashegyi gerinctúra",
    "shortDescription": "Túrázzon fel Közép-Szerbia legmagasabb csúcsára a Stara Planina csendes határgerincén, tágas havasi rétek között.",
    "longDescription": "A szerb–bolgár határon emelkedő Midžor (2169 m) a Babin Zub menedékház térségéből indulva széles, hullámzó alpesi gerincen érhető el technikai mászás nélkül, hegyi források és virágos rétek mentén.",
    "location": "Stara Planina / Knjaževac"
  },
  "F1-03": {
    "title": "Suva Planina gerincátkelés és Trem-csúcs",
    "shortDescription": "Járja be a Suva Planina borotvaéles mészkőgerincét a Trem-csúcsig (1810 m) Délkelet-Szerbia egyik leglátványosabb hegyi táján.",
    "longDescription": "A patkó alakú karsztgerincéről és függőleges falairól híres Suva Planina Bojanine Vode felől, a Devojački Grob nyergen át kínál emlékezetes csúcstúrát lenyűgöző kilátással a Zaplanje-völgyre.",
    "location": "Niška Banja / Suva Planina"
  },
  "F1-04": {
    "title": "Rajac hegyi rétek körtúra",
    "shortDescription": "Könnyed magaslati séta hullámzó réteken, fenyveseken és kilátópontokon át a Rajac-hegyen, mindössze két órára Belgrádtól.",
    "longDescription": "A Suvobor-hegység részét képező Rajac körtúrája turistaházakat, első világháborús emlékhelyeket és Šumadijára néző füves gerinceket köt össze – ideális egynapos, családbarát kirándulás.",
    "location": "Ljig / Suvobor"
  },
  "F1-05": {
    "title": "Veliki Štrbac Duna-szoros túraút",
    "shortDescription": "Kapaszkodjon fel a Đerdap Nemzeti Parkban a Veliki Štrbac csúcsra (768 m), ahonnan szédítő kilátás nyílik a Duna legkeskenyebb szorosára.",
    "longDescription": "A Vaskapu Kazán-szorosa fölött vezető ösvény védett tölgy- és gyertyánerdőn át kapaszkodik fel a sziklaperemre, ahonnan közel 800 méter magasból látható a 150 méternél is keskenyebbre szűkülő türkiz Duna.",
    "location": "Đerdap Nemzeti Park / Donji Milanovac"
  },
  "F1-06": {
    "title": "Vadlovak gerincösvénye a Stolovi-hegységben",
    "shortDescription": "Túrázzon a Stolovi panorámás gerincén az Ibar-völgy fölött, ahol szabadon élő ménesek legelnek a tágas hegyi réteken.",
    "longDescription": "A Kraljevo melletti Stolovi-hegység a Kamarište-gerincről (1375 m) és félvad lovairól híres; a Breznából induló ösvényről Maglič vára és az Ibar-szoros felé is páratlan kilátás nyílik.",
    "location": "Kraljevo / Stolovi-hegység"
  },
  "F1-07": {
    "title": "Divčibare ikercsúcs túra",
    "shortDescription": "Kellemes, családbarát hegyi túra a Maljen-fennsíkon, amely a Crni Vrh és a Golubac erdős csúcsait és kilátóit köti össze.",
    "longDescription": "A Valjevói-hegységben egész évben járható útvonal fenyveseken, tőzeges réteken és csendes gerinceken vezeti végig a kirándulókat a Crni Vrh (1096 m) és a Golubac (1050 m) csúcsai között.",
    "location": "Divčibare / Maljen"
  },
  "F1-08": {
    "title": "Beljanica-fennsík és vízesés-gerinctúra",
    "shortDescription": "Aktív emelkedés a buja Lisine karsztvízesés völgyéből a magányos, mészkő Beljanica-fennsíkra (1339 m).",
    "longDescription": "A Veliki Buk karsztforrástól induló hegyi túra bükkösökön át kapaszkodik fel a Beljanica karsztgerincére, ahol alpesi legelők, töbrök és széles kelet-szerbiai panoráma fogadja a túrázót.",
    "location": "Despotovac / Beljanica"
  },
  "F1-09": {
    "title": "Kopaonik Nebeske Stolice gerinc és Metođe séta",
    "shortDescription": "Fedezze fel a Kopaonikot a sípályákon túl: magashegyi gerincek, az ősi Nebeske Stolice szentély romjai és a Metođe természetvédelmi terület.",
    "longDescription": "A téli infrastruktúrától távol a Kopaonik Nemzeti Park érintetlen szubalpin tája tárul fel a „Mennyei trónusok” gerincén át egészen a védett Metođe erdei forrásáig.",
    "location": "Kopaonik Nemzeti Park"
  },
  "F1-10": {
    "title": "Povlen háromcsúcs-átkelés",
    "shortDescription": "Fedezze fel a Mali, Srednji és Veliki Povlen csendes csúcsait ősi bükkösök és hegyi legelők között a Valjevói-hegység szívében.",
    "longDescription": "A Valjevói-hegység legmagasabb csúcsai (Mali Povlen 1347 m) között kanyargó ösvény árnyas lombos erdőkön, mészkősziklákon és a tömegturizmustól távoli, magányos hegyi réteken vezet végig.",
    "location": "Valjevói-hegység / Povlen"
  },
  "G-05": {
    "title": "Šumadija hagyományos opanak bőrművessége",
    "shortDescription": "Lesse el a mester opančari kézművesek munkáját, ahogyan növényi cserzésű bőrszíjakból fonják a jellegzetes felkunkorodó orrú (kljun) szerb bocskort.",
    "longDescription": "Az opanak Szerbia ikonikus kézzel fonott bőrlábbelije. A šumadijai műhelyekben a mesterek vékony szíjakra hasítják a növényi cserzésű bőrt, megfonják a talpat és kialakítják a vidékre jellemző orrot, miközben régi szerszámokat és népviseleti hagyományokat mutatnak be.",
    "location": "Kragujevac / Šumadija"
  },
  "G-06": {
    "title": "Működő vízimalmok a Gradac és Mionica folyókon",
    "shortDescription": "Látogasson el kristálytiszta karsztfolyók hajtotta évszázados fa vízimalmokba, ahol súlyos malomkövek őrölnek friss kukoricalisztet.",
    "longDescription": "A Gradac folyó és a Kolubara mellékvizei mentén történelmi fa vízimalmok őrzik az élő molnárhagyományt: a vízkerék lassan forgatja a természetes malomköveket, amelyekből friss kukorica-, hajdina- és búzaliszt készül.",
    "location": "Valjevo / Gradac folyó"
  },
  "G-08": {
    "title": "Szerémségi tölgy- és akácfa kádárműhelyek",
    "shortDescription": "Lépjen be a hagyományos szerémségi kádárműhelyekbe, ahol a pinter mesterek nyílt tűz fölött hajlítják a boros- és rakijás hordók dongáit.",
    "longDescription": "A Szerémség gazdag bor- és pálinkakultúrája a kádármesterek tudására épül: a természetesen szárított helyi tölgy- és akácdongákat nyílt tűzön hajlítják, majd vasabroncsokkal fogják össze – a látogatók a teljes folyamatot közelről láthatják.",
    "location": "Szávaszentdemeter (Sremska Mitrovica) / Fruška Gora"
  },
  "G-09": {
    "title": "Svrljigi frula- és dudafaragó műhelyek",
    "shortDescription": "Fedezze fel Délkelet-Szerbiában, hogyan faragják, fúrják és hangolják kézzel a hagyományos fa furulyákat (frula) és svrljigi dudákat (gajde).",
    "longDescription": "A svrljigi vidék legendás népzenei hagyományáról és fafúvós hangszermestereiről. Érlelt szilva-, juhar- és puszpángfából kézzel fúrják és hangolják a hangszereket; a látogatást rövid élő zenei bemutató kíséri.",
    "location": "Svrljig / Kelet-Szerbia"
  },
  "G-10": {
    "title": "A Pešter-fennsík kézműves sajttermelő gazdaságai",
    "shortDescription": "Látogasson el a Pešter-fennsík magashegyi gazdaságaiba, és kóstolja meg a fadézsa-érlelésű híres sjenicai fehér sajtot.",
    "longDescription": "A szeles Pešter-fennsík kiterjedt havasi legelőin legelő juhok és tehenek tejéből készül a híres sjenicai sajt. A pásztorcsaládok hagyományos fadézsákban érlelik a sós lében tárolt sajtokat, szívélyes vendéglátással és kóstolóval fogadva a látogatókat.",
    "location": "Sjenica / Pešter-fennsík"
  },
  "PKG-006": {
    "title": "Piroti kilimszövés és a Stara Planina vadonja",
    "shortDescription": "Fedezze fel az UNESCO által elismert, évszázados piroti kilim kézi szövés hagyományát a Stara Planina látványos csúcsai, vízesései és kőfalvai árnyékában.",
    "longDescription": "Pirot a szerb szőnyegszövés fővárosa, amely függőleges szövőszéken, sűrű hegyi gyapjúból és természetes festékekkel készülő geometrikus kilimjeiről híres. A város fölé magasodó Stara Planina vad legelői, vörös sziklaszorosai és kőfalvai hiteles találkozást kínálnak az élő népművészettel és hegyi kultúrával.",
    "location": "Pirot és Stara Planina"
  },
  "PKG-007": {
    "title": "Felix Romuliana és Negotin kő borospincéi",
    "shortDescription": "Merüljön el az UNESCO-listás Felix Romuliana késő római császári pompájában, majd kóstoljon borokat Rajac és Rogljevo ősi kőpincéiben.",
    "longDescription": "Galerius császár III–IV. századi monumentális palotája, Felix Romuliana (Gamzigrad) páratlan mozaikjaival és tornyaival, majd a közeli Negotin-völgy XVIII–XIX. századi kőpincefalvai (Rajačke és Rogljevačke Pimnice) rendkívüli utazást fűznek össze az ókori örökség és a kelet-szerbiai borkultúra között.",
    "location": "Zaječar és Negotin-völgy"
  },
  "PKG-008": {
    "title": "Tara hegyvidéki menedék és Drina-kanyon",
    "shortDescription": "Ősi fenyvesek, szédítő kilátók a smaragdzöld Drina fölött és az endemikus szerb luc (Pančić-luc) Nyugat-Szerbia vad szívében.",
    "longDescription": "A Tara Nemzeti Park sűrű fenyő- és bükkerdeivel, mészkőkanyonjaival és a ritka Pančić-luccal Nyugat-Szerbia legtisztább természeti menedéke. A Banjska Stena kilátótól az erdei sétákon és e-bike utakon át a Drina panorámájáig nyugodt, természetközeli élményt nyújt.",
    "location": "Tara Nemzeti Park és Bajina Bašta"
  },
  "PKG-016": {
    "title": "Niš császári öröksége és történelmi emlékezete",
    "shortDescription": "Utazás Nagy Konstantin szülőhelyének Mediana villájától az oszmán Sztambul-kapun át a megrendítő Koponyatoronyig (Ćele Kula).",
    "longDescription": "Niš a Balkán történelmének metszéspontja: Nagy Konstantin több mint 1000 m²-nyi mozaikot őrző Mediana villája, a XVIII. századi Niši erőd és az 1809-es Ćele Kula emlékmű együtt, a Kazandžijsko Sokače déli vendéglátásával kiegészítve idézi fel a város gazdag múltját.",
    "location": "Niš és Mediana"
  },
  "PKG-017": {
    "title": "Đavolja Varoš és Prolom ásványvíz-menedék",
    "shortDescription": "Fedezze fel az Ördögváros mintegy 200 kősapkás földpiramisát, összekapcsolva Prolom Banja lúgos gyógyvizének nyugalmával.",
    "longDescription": "A dél-szerbiai Radan-hegységben magasodó Đavolja Varoš kétszáz különleges eróziós oszlopa és vöröses ásványvízforrásai mellett a közeli Prolom Banja csendes tölgyerdők között kínál erősen lúgos termálvizes pihenést.",
    "location": "Kuršumlija és Radan-hegység"
  },
  "PKG-018": {
    "title": "Resava föld alatti palotája és a Lisine karsztvízesés",
    "shortDescription": "Ereszkedjen le a 80 millió éves Resava-barlang termeibe, majd ebédeljen a zubogó Veliki Buk vízesés mellett Lisinében.",
    "longDescription": "A színes cseppkőoszlopairól híres Resava-barlang és a Beljanica lábánál mésztufa lépcsőkön lezúduló Lisine (Veliki Buk) vízesés árnyas pisztrángos éttermeivel a Pomoravlje vidékének legbékésebb természeti kirándulása.",
    "location": "Despotovac és Beljanica"
  },
  "PKG-024": {
    "title": "Vrnjačka Banja ásványvízforrásai és termál-wellness",
    "shortDescription": "Sétáljon osztrák–magyar hangulatú parkpromenádokon, keljen át a Szerelem hídján, és élvezze Szerbia királyi fürdővárosának forrásait.",
    "longDescription": "A római Aquae Orcinae óta ismert Vrnjačka Banja századfordulós villáival, árnyas parkjaival, hét ásványvízforrásával, a Szerelem hídjával és a Goč patakjai menti friss pisztrángos konyhával teljes testi-lelki feltöltődést kínál.",
    "location": "Vrnjačka Banja és Goč"
  },
  "PKG-028": {
    "title": "Antalfalvai (Kovačica) naiv műhelyek és bánáti kézművesség",
    "shortDescription": "Látogasson el a kovačicai szlovák naiv festőmesterek színpompás műtermeibe, és fedezze fel Bánát szövő- és kerámiahagyományait.",
    "longDescription": "Kovačica az 1940-es évek óta világhírű naiv művészeti központ. A galérián túl az élő családi műtermek – köztük Zuzana Halupová öröksége –, hegedűkészítő műhelyek, bánáti szövőszékek és pannon tanyasi ízek adják e különleges kulturális találkozás bensőséges hangulatát.",
    "location": "Antalfalva (Kovačica) és Padina, Bánát"
  }
}
$payload_4c_6$::jsonb;
  v_target_ids CONSTANT TEXT[] := ARRAY['100','101','102','103','104','105','106','107','108','109','110','112','113','114','115','117','118','119','120','123','124','125','126','127','129','130','131','133','134','135','136','137','138','139','140','141','142','143','144','145','146','147','148','149','150','151','152','153','154','155','156','157','158','159','160','161','162','163','164','94','95','96','97','98','99','F1-01','F1-02','F1-03','F1-04','F1-05','F1-06','F1-07','F1-08','F1-09','F1-10','G-05','G-06','G-08','G-09','G-10','PKG-006','PKG-007','PKG-008','PKG-016','PKG-017','PKG-018','PKG-024','PKG-028']::TEXT[];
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
  PERFORM pg_advisory_xact_lock(2026121511);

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
$wave4_4c_6_forward$;

COMMIT;
