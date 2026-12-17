/**
 * Authoritative Translation Repair Payload — Part 1 (SR, ZH, DE)
 * Repairs the 47 Serbia recommendation IDs corrupted in WP-09 / Phase 2B / Phase 2C
 * plus ID "2" (Manasija Monastery) in DE, and 2 ZH stutter typos (IDs "41", "83").
 */

export interface TranslationRecord {
  title: string;
  shortDescription: string;
  longDescription: string;
  location: string;
}

export const SR_REPAIRS: Record<string, TranslationRecord> = {
  "12": {
    title: "Vidikovac Banjska stena",
    shortDescription: "Najdramatičnija panorama u Srbiji iznad smaragdnog kanjona reke Drine u Nacionalnom parku Tara.",
    longDescription: "Smešten na 1.065 metara nadmorske visine, vidikovac Banjska stena pruža najupečatljiviji pogled na kanjon reke Drine dubok 1.000 metara i smaragdno jezero Perućac. Staza prolazi kroz guste šume endemske Pančićeve omorike, živog fosila iz tercijara, a u svitanje igra planinske magle i krečnjačkih litica stvara prizor netaknute evropske divljine.",
    location: "Nacionalni park Tara"
  },
  "13": {
    title: "Đavolja Varoš",
    shortDescription: "Prirodni fenomen od preko 200 kamenih figura nastalih erozijom, obavijen starim lokalnim legendama.",
    longDescription: "Đavolja Varoš je geološka retkost sastavljena od 202 andezitske kule visine od 2 do 15 metara, nastale hiljadugodišnjom erozijom vulkanskog tufa. Lokalitet obuhvata i dva izrazito kisela mineralna izvora — Đavolju vodu i Crveno vrelo (pH 1,5), spajajući retku geološku pojavu sa dubokim balkanskim predanjima o okamenjenim svatovima.",
    location: "Kuršumlija"
  },
  "16": {
    title: "Feliks Romulijana (Gamzigrad)",
    shortDescription: "Carska palata imperatora Galerija pod zaštitom UNESCO-a sa izuzetnim rimskim podnim mozaicima.",
    longDescription: "Feliks Romulijana u Gamzigradu bila je carska rezidencija rimskog imperatora Galerija (293–311), podignuta u čast njegove majke Romule. Ovaj UNESCO spomenik obuhvata moćne bedeme sa 20 kula, ostatke dva hrama i vrhunske kasnoantičke mozaike — među kojima se izdvajaju Dionis i Venatori.",
    location: "Gamzigrad, Zaječar"
  },
  "17": {
    title: "Arheološki park Viminacijum",
    shortDescription: "Antička prestonica rimske provincije sa očuvanim rimskim brodovima i skeletom mamuta starim milionima godina.",
    longDescription: "Viminacijum je bio glavni grad rimske provincije Gornja Mezija i važan vojni logor Sedme Klaudijeve legije koji je na vrhuncu imao oko 40.000 stanovnika. Kompleks obuhvata amfiteatar, terme sa podnim grejanjem, mauzolej i jedinstveni Mamut park sa skeletom mamutice Vike pronađenim 27 metara pod zemljom.",
    location: "Kostolac, Požarevac"
  },
  "18": {
    title: "Đerdapska klisura",
    shortDescription: "Najduža rečna klisura u Evropi i grandiozna granica carstava gde Dunav prolazi kroz Gvozdenu kapiju.",
    longDescription: "Đerdapska klisura predstavlja najveći rečni proboj u Evropi, gde Dunav seče Karpate i Balkanske planine kroz četiri klisure i tri kotline. Nekadašnji rimski Limes čuva Trajanovu tablu iz 100. godine, a na najužem delu Kazana reka se sužava na svega 150 metara uz dubinu do 90 metara.",
    location: "Golubac – Donji Milanovac"
  },
  "19": {
    title: "Golubačka tvrđava",
    shortDescription: "Jedno od najlepših srednjovekovnih utvrđenja na Dunavu, čuvar ulaza u Đerdapsku klisuru.",
    longDescription: "Podignuta na samom ulazu u Gvozdenu kapiju, Golubačka tvrđava iz 14. veka broji deset kula povezanih masivnim bedemima. Kroz vekove su je branili Srbi, Ugari i Osmanlije, a despot Stefan Lazarević značajno ju je proširio 1403. godine. Nakon temeljite obnove 2019. godine, danas je prvoklasan istorijski kompleks nad Dunavom.",
    location: "Golubac"
  },
  "20": {
    title: "Lepenski Vir",
    shortDescription: "Najznačajnije mezolitsko arheološko nalazište Evrope staro više od 8.000 godina sa jedinstvenim praistorijskim skulpturama.",
    longDescription: "Lepenski Vir, koji je 1967. otkrio Dragoslav Srejović, najstarije je planski građeno naselje na svetu (9500–6000. p. n. e.). Kultura je čuvena po trapezastim osnovama kuća i prvim monumentalnim skulpturama Evrope sa ribolikim ljudskim licima. Savremeni muzej štiti izvorno nalazište i pripoveda o rađanju prve rečne civilizacije na Dunavu.",
    location: "Blizu Donjeg Milanovca"
  },
  "21": {
    title: "Fruška gora",
    shortDescription: "Vojvođanska „Sveta gora” koja spaja šumski mir sa 16 pravoslavnih manastira i vrhunskim vinarijama.",
    longDescription: "Fruška gora je kulturno i prirodno utočište severne Srbije, poznato po srednjovekovnim manastirima koji su vekovima čuvali srpski identitet. Danas spaja butik vinarije, uređene šumske staze i manastirski med, pružajući idealan beg od 1 do 3 dana u znaku tišine, biljne tradicije i lagane seoske gastronomije.",
    location: "Nacionalni park Fruška gora"
  },
  "22": {
    title: "Mokra Gora",
    shortDescription: "Najfilmskiji planinski kraj Srbije, dom legendarne muzejske železnice Šarganska osmica i tradicionalne drvene arhitekture.",
    longDescription: "Mokra Gora donosi nostalgično putovanje kroz zapadnu Srbiju čije je srce Šarganska osmica — inženjersko remek-delo uskotračne pruge koja u obliku broja osam prolazi kroz tunele i planinske useke. Kraj povezan sa rediteljem Emirom Kusturicom spaja planinsku tradiciju, industrijsko nasleđe i prepoznatljivu estetiku Drvengrada.",
    location: "Zlatiborski okrug"
  },
  "25": {
    title: "Rajačke pimnice",
    shortDescription: "Jedinstveno vinsko selo sa preko 270 kamenih podruma iz 18. veka i autentičnom vinskom tradicijom istočne Srbije.",
    longDescription: "Rajačke pimnice predstavljaju neponovljivu celinu kamenih vinskih podruma građenih od sredine 18. do početka 20. veka isključivo za odležavanje vina. Uz obližnje staro groblje sa kamenim spomenicima solarnih motiva, kraj je čuven po retkoj autohtonoj sorti Crna tamjanika i iskrenom teroaru Negotinske Krajine.",
    location: "Blizu Negotina"
  },
  "26": {
    title: "Stara planina",
    shortDescription: "Jedan od najmanje urbanizovanih planinskih masiva Srbije sa netaknutom divljinom, vodopadima i starim stočarskim tradicijama.",
    longDescription: "Stara planina čuva najviši vrh uže Srbije, Midžor (2.169 m), kameno selo Gostušu i čuvene vodopade poput Tupavice (25 m), koja se zimi pretvara u ledenu zavesu. Za istinske ljubitelje prirode pruža susret sa starim pastirskim životom pirotskog kraja, planinskim sirevima, lekovitim biljem i dubokom tišinom daleko od gradske vreve.",
    location: "Jugoistočna Srbija"
  },
  "27": {
    title: "Restoran Homa",
    shortDescription: "Pionir savremene visoke kuhinje u Beogradu — minimalistički prostor koji spaja domaće namirnice i moderne kulinarske tehnike.",
    longDescription: "Homa na Dorćolu, pod vođstvom šefa Filipa Ćirića, intelektualni je predvodnik beogradske fine-dining scene. Minimalistički beli ambijent usmerava pažnju na degustacione menije od 8 ili 12 sledova, gde domaći teroar — mangulica, šumski tartufi i sezonsko bilje — dobija savremenu evropsku interpretaciju prepoznatu i u Mišlenovom vodiču.",
    location: "Dorćol, Beograd"
  },
  "29": {
    title: "Kalemegdanska terasa",
    shortDescription: "Večera u zalazak sunca i džez unutar zidina Beogradske tvrđave sa pogledom na ušće Save u Dunav.",
    longDescription: "Smeštena kod Zindan kapije iz 15. veka na Beogradskoj tvrđavi, Kalemegdanska terasa decenijama je mesto susreta beogradske elegancije. Spaja francuski nadahnutu visoku kuhinju, pogled na Veliko ratno ostrvo i ušće dve reke, dok večeri uz džez prizivaju otmenost međuratnog Beograda.",
    location: "Kalemegdan, Beograd"
  },
  "30": {
    title: "Drvengrad (Mećavnik)",
    shortDescription: "Umetničko drveno planinsko selo reditelja Emira Kusturice — spoj tradicionalne arhitekture, filma i planinske kulture.",
    longDescription: "Drvengrad na brdu Mećavnik, poznat i kao Küstendorf, umetnička je celina stvorena za film „Život je čudo” iz 2004. godine. Sve drvene građevine — uključujući crkvu Svetog Save i bioskop — prenete su sa starih seoskih imanja, a selo svake godine okuplja svetske filmske autore na festivalu Kustendorf.",
    location: "Mokra Gora"
  },
  "32": {
    title: "Nacionalni park Tara",
    shortDescription: "Najjača planinska destinacija Srbije za šumski oporavak i čist vazduh — guste četinarske šume, kanjon Drine i Banjska stena.",
    longDescription: "Nacionalni park Tara dom je živog fosila Pančićeve omorike (Picea omorika), koju je 1875. otkrio Josif Pančić. Obuhvata visoke šumske visoravni, 1.000 metara dubok kanjon Drine i stanište mrkog medveda. Odsustvo masovnog turizma čini Taru istinskom riznicom evropskog biodiverziteta i mestom dubokog oporavka.",
    location: "Zapadna Srbija"
  },
  "33": {
    title: "Tri šešira (Skadarlija)",
    shortDescription: "Jedan od najstarijih i najprepoznatljivijih tradicionalnih restorana u Beogradu koji čuva duh boemske Skadarlije od 1864.",
    longDescription: "Osnovana 1864. godine, kafana Tri šešira najstariji je restoran u kaldrmisanoj Skadarliji i čuvar beogradskih društvenih rituala 19. veka. Ugostila je svetske velikane i umetnike, a prepoznatljiva je po domaćim čorbama, specijalitetima sa roštilja i živoj starogradskoj muzici.",
    location: "Skadarlija, Beograd"
  },
  "34": {
    title: "Subotica i Palić",
    shortDescription: "Prefinjena srednjoevropska enklava čuvena po mađarskoj secesiji i istorijskom jezerskom odmaralištu sa olimpijskim nasleđem.",
    longDescription: "Subotica je evropska prestonica mađarske secesije, predvođena Rajhlovom palatom (1904) i Gradskom kućom ukrašenom Žolnai keramikom. Obližnje jezero Palić bilo je otmeno austrougarsko letovalište koje je 1880. ugostilo Palićke sportske igre, dok peskoviti vinogradi rađaju čuvena vina sa peska.",
    location: "Severna Vojvodina"
  },
  "36": {
    title: "Naivno slikarstvo Kovačice",
    shortDescription: "Međunarodno priznati umetnički pokret slovačke zajednice u Banatu — živopisni, sanjarski prikazi seoskog života.",
    longDescription: "Kovačica je svetski kulturni fenomen u kome slovačka zajednica od 1940-ih neguje autentičnu školu naivnog slikarstva. Najpoznatija umetnica Zuzana Halupova (1925–2001) dobila je priznanje UNICEF-a, a slike jarkih boja i panonskih motiva čuvaju iskrenu vezu sa ruralnim nasleđem i danas privlače svetske kolekcionare.",
    location: "Južni Banat"
  },
  "37": {
    title: "Restoran Ambar",
    shortDescription: "Savremeni balkanski koncept malih tanjira na obali Save — moderan i otmen uvod u regionalne ukuse.",
    longDescription: "Smešten u crvenim ciglenim magacinima Beton hale, Ambar spaja tradiciju i savremenu gastronomiju kroz koncept „balkanskih tapasa” za deljenje. Ajvar, kajmak, urnebes i specijaliteti sa roštilja prate probrana srpska vina i više od 40 vrhunskih domaćih rakija.",
    location: "Beton hala, Beograd"
  },
  "42": {
    title: "Salon 1905",
    shortDescription: "Raskošno fine-dining iskustvo u istorijskom zdanju Geozavoda — spoj kraljevske estetike i vrhunskih evropskih kulinarskih tehnika.",
    longDescription: "Salon 1905 nalazi se u čuvenoj zgradi Beogradske zadruge (Geozavod) iz 1907–1910. godine, remek-delu secesije i akademizma Nikole Nestorovića i Andre Stevanovića. Enterijer od mermera, bronze i zlatnih listića prati prefinjena kuhinja koja spaja domaće organske sastojke i klasične evropske tehnike u duhu beogradske Bel epoke.",
    location: "Savamala, Beograd"
  },
  "44": {
    title: "Muzej na otvorenom „Staro selo” Sirogojno",
    shortDescription: "Autentično etno-selo koje čuva planinski život 19. veka i dom legendarne tradicije pletenja iz Sirogojna.",
    longDescription: "Muzej „Staro selo” u Sirogojnu živi je prikaz dinarske planinske kulture sa preko 40 autentičnih drvenih brvnara starih i do 150 godina, prenetih iz zlatiborskih sela. Mesto je i kolevka čuvenog stila džempera iz Sirogojna koji je 1970-ih osvojio pariske modne piste, spajajući zanatstvo i nasleđe.",
    location: "Zlatiborski kraj"
  },
  "45": {
    title: "Niška tvrđava",
    shortDescription: "Monumentalna osmanska tvrđava podignuta na rimskim temeljima u rodnom gradu cara Konstantina Velikog.",
    longDescription: "Niška tvrđava je slojevito svedočanstvo balkanske istorije — sadašnje osmansko utvrđenje iz 1723. godine stoji iznad antičkog Naisa i vizantijskih ostataka. Unutar bedema nalaze se Bali-begova džamija iz 16. veka, rimski lapidarijum i stari hamam, a leti tvrđava postaje pozornica čuvenog Nišville džez festivala.",
    location: "Niš, južna Srbija"
  },
  "46": {
    title: "Resavska pećina",
    shortDescription: "Jedan od najlepših uređenih pećinskih sistema Balkana sa dvoranama i kalcitnim nakitom starim milionima godina.",
    longDescription: "Otkrivena 1962. godine, Resavska pećina duga je 4,5 km, od čega je 800 metara osvetljeno i uređeno za posetioce. Njene dvorane nastajale su 80 miliona godina i krase ih beli i crveni kalcitni stubovi uz stalnu temperaturu od 7 °C. U spoju sa obližnjim manastirom Manasija čini izuzetan celodnevni izlet.",
    location: "Centralno-istočna Srbija"
  },
  "47": {
    title: "Comunale Caffè e Cucina",
    shortDescription: "Savremeni kosmopolitski duh Beograda na obali Save — mediteranska kuhinja i industrijski šik u Beton hali.",
    longDescription: "Comunale u Beton hali pionir je industrijskog šika na beogradskom priobalju. Dug zajednički sto podstiče opušteni mediteranski ritual obedovanja uz precizne italijanske i jadranske ukuse, sporo fermentisane pice i svežu ribu u samom srcu oživljene rečne luke.",
    location: "Beton hala, Beograd"
  },
  "48": {
    title: "Lazarev kanjon",
    shortDescription: "Jedan od najdivljijih i najdubljih kanjona Srbije — netaknute krečnjačke litice i šume za istinske ljubitelje divljine.",
    longDescription: "Lazarev kanjon je najdublji i najduži kanjon istočne Srbije sa 4,5 km gotovo vertikalnih krečnjačkih stena i izuzetnim biodiverzitetom. Krije preko 70 pećina, uključujući čuvenu Lazarevu pećinu, nekadašnje utočište hajduka, i predstavlja surovu, nekomercijalizovanu divljinu idealnu za potpuni digitalni detoks.",
    location: "Blizu Bora"
  },
  "52": {
    title: "Pirotska gastronomija",
    shortDescription: "Duboko autentična planinska kuhinja jugoistočne Srbije — čuvena po kačkavalju, peglanoj kobasici, jagnjetini i tradiciji ćilima.",
    longDescription: "Pirot spaja vekovnu tradiciju pirotskog ćilima sa vrhunskim balkanskim teroarom. Pirotska peglana kobasica i zreli pirotski kačkavalj nose oznaku geografskog porekla, dok sporo pečena staroplaninska jagnjetina zaokružuje iskrenu pastirsku kuhinju najvišeg zanatskog integriteta.",
    location: "Jugoistočna Srbija"
  },
  "54": {
    title: "Hram Svetog Save",
    shortDescription: "Jedan od najvećih pravoslavnih hramova na svetu i snažan simbol savremenog srpskog identiteta sa zlatnim mozaicima.",
    longDescription: "Hram Svetog Save na Vračaru dominira beogradskom panoramom kupolom visokom 70 metara. Unutrašnjost krasi 15.000 kvadratnih metara zlatnih mozaika po zamisli Nikolaja Muhina — jedan od najvećih mozaičkih poduhvata u hrišćanskoj istoriji — dok donji nivo čuva raskošnu Kriptu u mermeru i zlatu.",
    location: "Vračar, Beograd"
  },
  "55": {
    title: "Vinski putevi Šumadije",
    shortDescription: "Najambicioznija savremena vinska regija Srbije — valoviti brežuljci, butik vinarije i preporod autohtonih sorti.",
    longDescription: "Šumadija, često nazivana „srpskom Toskanom”, središte je savremene vinske renesanse. Vinarije poput Aleksandrovića i Radovanovića oživele su kraljevsku vinsku tradiciju Oplenca iz 1920-ih, negujući sovinjon blan, rizling i autohtoni prokupac na krečnjačkim brdima centralne Srbije.",
    location: "Centralna Srbija"
  },
  "56": {
    title: "Oplenac i Kraljevski mauzolej",
    shortDescription: "Dinastičko srce moderne Srbije — crkva na brdu sa jednim od najraskošnijih mozaičkih enterijera u Evropi.",
    longDescription: "Zadužbina kralja Petra I Karađorđevića na Oplencu obuhvata crkvu Svetog Đorđa i Kraljevski mauzolej. Unutrašnjost čini 725 mozaičkih kompozicija od preko 40 miliona staklenih kockica u 15.000 nijansi, koje verno prenose najlepše srpske srednjovekovne freske iz Studenice, Mileševe i Gračanice.",
    location: "Topola, centralna Srbija"
  },
  "57": {
    title: "Planinski centar Kopaonik",
    shortDescription: "Vodeći visokoplaninski centar Srbije — celogodišnja destinacija za skijanje, planinarenje i luksuzni wellness na „Planini sunca”.",
    longDescription: "Kopaonik je poznat kao „Planina sunca” zahvaljujući subalpskoj mikroklimi sa preko 160 sunčanih dana godišnje. Nekada srednjovekovno rudarsko središte, danas je vodeći skijaški i wellness centar Srbije sa vrhunskim hotelima, čistim vazduhom i endemskim vrstama Nacionalnog parka Kopaonik.",
    location: "Južna Srbija"
  },
  "58": {
    title: "Kafane starog Zemuna",
    shortDescription: "Autentična rečna kultura obedovanja na Zemunskom keju — riblji restorani, srednjoevropska arhitektura i tamburaši.",
    longDescription: "Stari Zemun čuva prepoznatljivi habzburški šarm, a njegove kafane duž Dunavskog keja decenijama neguju starogradsku muziku i vrhunsku riblju čorbu. Pod senkom Milenijumske kule na Gardošu iz 1896. godine, Zemun nudi lagani ritam reke i nezaboravne večeri uz tamburicu.",
    location: "Zemun, Beograd"
  },
  "62": {
    title: "Specijalni rezervat prirode Carska bara",
    shortDescription: "Jedan od najbogatijih močvarnih ekosistema Balkana — utočište za preko 250 vrsta ptica duž kanala Panonske nizije.",
    longDescription: "Carska bara je ramsarsko močvarno područje na ušću Begeja u Tisu, satkano od tršćaka, vrbaka i panonskih stepa. Dom je preko 250 vrsta ptica, uključujući retku crvenu čaplju i orla belorepana, a tiha vožnja brodićem Starim Begejom donosi potpuni mir usred praistorijske ravnice.",
    location: "Blizu Zrenjanina"
  },
  "63": {
    title: "Butik destilerije rakije",
    shortDescription: "Putovanje kroz srpski pokret zanatskih destilata — porodične destilerije posvećene teroaru šljive, dunje i kajsije.",
    longDescription: "Pokret butik rakija predstavlja balkanski pandan svetu vrhunskih singl-malt viskija, sa porodičnim destilerijama koje prednost daju kvalitetu i teroaru. Autohtone sorte poput crvene ranke ili viljamovke odležavaju u srpskom hrastu, stvarajući slojevite arome koje otkrivaju alhemiju voća i ritual srpskog gostoprimstva.",
    location: "Više regija Srbije"
  },
  "67": {
    title: "Radionica pirotskog ćilima",
    shortDescription: "Upisano na UNESCO listu nematerijalnog kulturnog nasleđa čovečanstva — ručno tkanje na vertikalnom razboju sa drevnim ornamentima.",
    longDescription: "Pirotsko ćilimarstvo, upisano na UNESCO Reprezentativnu listu nematerijalnog kulturnog nasleđa čovečanstva, vekovna je tradicija dvostranog geometrijskog tkanja od staroplaninske vune sa 95 šara i 122 ornamenta. U radionicama poput „Damskog srca” nastaju tekstilna remek-dela koja su nekada darivana kraljevima i carevima.",
    location: "Pirot, jugoistočna Srbija"
  },
  "70": {
    title: "Sabor trubača u Guči",
    shortDescription: "Najveći svetski skup duvačkih orkestara — sirova, snažna eksplozija balkanske energije i trubačke virtuoznosti.",
    longDescription: "Guča je nezvanična svetska prestonica balkanske trube čiji koreni sežu u 19. vek, a izraz spaja narodnu tradiciju i emotivnu romsku virtuoznost. Sa stotinama hiljada posetilaca svakog leta, Dragačevski sabor trubača pruža neponovljivo zvučno i gastronomsko iskustvo juga i zapada Srbije.",
    location: "Guča, jugozapadna Srbija"
  },
  "72": {
    title: "Vojvođanski salaši (etno-imanja)",
    shortDescription: "Vrhunsko „Slow Food” iskustvo u Panonskoj niziji — višečasovni ručkovi na istorijskim imanjima iz 19. veka.",
    longDescription: "Salaši su duhovni i gastronomski oslonac Vojvodine, a čuvena imanja poput Salaša 137 čuvaju ritam panonskog sela 19. veka. Sporo pečena pačetina sa makom, domaće štrudle, lokalna vina i tiha akustika tamburaša čine salaš savršenim utočištem daleko od gradske žurbe.",
    location: "Okolina Novog Sada / Vojvodina"
  },
  "75": {
    title: "Šumski oporavak na Tari i uspon na Banjsku stenu",
    shortDescription: "Jedna od najblagotvornijih kratkih pešačkih tura na Balkanu — guste četinarske šume koje se iznenada otvaraju nad kanjonom Drine.",
    longDescription: "Staza ka Banjskoj steni istinska je šumska terapija kroz šume endemske Pančićeve omorike. Završni vidikovac nad 1.000 metara dubokim kanjonom Drine pruža osećaj potpune prostranosti i mentalnog rasterećenja, dostupan i rekreativcima bez napornog alpskog uspona.",
    location: "Nacionalni park Tara"
  },
  "76": {
    title: "Lagani rafting Drinom i rečne brvnare",
    shortDescription: "Spust niskog intenziteta posvećen miru kanjona, smaragdnoj planinskoj vodi i odmoru na reci.",
    longDescription: "Lagani rafting Drinom u prvi plan stavlja smaragdni spokoj reke umesto adrenalinske trke. Plovidba prolazi pored čuvene Kućice na steni iz 1968. godine, uz ručkove na drvenim splavovima sa svežom pastrmkom i domaćom rakijom u jednom od najčistijih rečnih ekosistema Evrope.",
    location: "Zapadna Srbija / Drina"
  },
  "77": {
    title: "Planina Durmitor i Crno jezero (ekskurzija)",
    shortDescription: "Lednička jezera, umereno planinarenje i krečnjački vrhovi u predelu pod zaštitom UNESCO-a.",
    longDescription: "Nacionalni park Durmitor na severu Crne Gore prirodno zaokružuje putovanje po zapadnoj Srbiji. Krasi ga 18 ledničkih jezera poznatih kao „gorske oči”, sa čuvenim Crnim jezerom, dok grandiozni most na Đurđevića Tari iz 1940. spaja dve strane najdubljeg evropskog kanjona.",
    location: "Severna Crna Gora"
  },
  "78": {
    title: "E-bajk vinske rute Fruške gore",
    shortDescription: "Lagana vožnja električnim biciklom kroz šumske puteve, vinograde, manastire i butik vinarije.",
    longDescription: "E-bajk rute kroz Frušku goru spajaju umerenu fizičku aktivnost, kulturu i enogastronomiju. Kružne trase povezuju fruškogorske manastire sa butik vinarijama oko Iriga i Sremskih Karlovaca, čuvenim po aromatičnom bermetu, po asfaltiranim šumskim i vinogradarskim putevima.",
    location: "Fruška gora"
  },
  "79": {
    title: "Privatna Drinska regata",
    shortDescription: "Kurirani privatni spust drvenim splavovima kroz smaragdni kanjon sa kupanjem i ručkom na vodi.",
    longDescription: "Privatno iskustvo Drinske regate pretvara plovidbu kroz kanjon Drine u intimni rečni ritual. Daleko od gužve masovne manifestacije, privatni drveni splavovi sa kuhinjom na vodi, osvežavajućim stajankama za plivanje i dubokim zelenilom obala nude potpuni mir i opuštanje.",
    location: "Bajina Bašta / Drina"
  },
  "80": {
    title: "Ada Ciganlija — aktivni život na vodi",
    shortDescription: "Beogradska zona kretanja na otvorenom: biciklizam, kajak, veslanje na dasci i šetnja šumom u samom gradu.",
    longDescription: "Ada Ciganlija, „beogradsko more”, poluostrvo je sa Plavom zastavicom na reci Savi, sedam kilometara dugim jezerom, devet kilometara plaža i gustim šumskim i biciklističkim stazama. Predstavlja najbrži gradski beg za kajak, veslanje i aktivan odmor na vodi.",
    location: "Beograd"
  },
  "81": {
    title: "Via Ferrata Kablar — lagana vertikalna avantura",
    shortDescription: "Obezbeđene penjačke rute prilagođene početnicima sa spektakularnim panoramama Ovčarsko-kablarske klisure.",
    longDescription: "Via Ferrata Kablar je osigurana penjačka staza na krečnjačkim liticama planine Kablar iznad meandara Zapadne Morave i deset srednjovekovnih manastira „srpske Svete gore”. Osmišljena je za aktivne putnike koji žele bezbedan vertikalni izazov i savršeno se dopunjuje opuštanjem u termalnim vodama obližnje Ovčar Banje.",
    location: "Ovčarsko-kablarska klisura"
  },
  "82": {
    title: "Jahanje na zlatiborskim visoravnima",
    shortDescription: "Kurirane ture jahanja preko talasastih planinskih pašnjaka, borovih šuma i mirnih seoskih staza.",
    longDescription: "Zlatiborska visoravan (900–1.100 m) čuva dugu konjičku tradiciju stvorenu za blage pašnjake i borove šume zapadne Srbije. Vođene ture prate stare seoske staze daleko od komercijalnog centra, spajajući lagano kretanje i blagotvornu mikroklimu vazdušne banje.",
    location: "Zlatiborski kraj"
  },
  "84": {
    title: "Kajaking u zalazak sunca pod Beogradskom tvrđavom",
    shortDescription: "Meditativno veslanje na ušću Save u Dunav sa pogledom na zidine Kalemegdana, splavove i Pobednika sa vode.",
    longDescription: "Kajaking na ušću Save u Dunav otkriva dvomilenijumsku istoriju Beograda iz potpuno drugačijeg ugla. Veslajući pod austrougarskim i osmanskim bedemima Beogradske tvrđave u suton, posetioci doživljavaju smirujući kontrast između veličine reka, osvetljenog Pobednika i gradske panorame.",
    location: "Ušće, Beograd"
  },
  "85": {
    title: "Splavarenje Tarom — rafting kanjonom Tare",
    shortDescription: "Rafting i splavarenje kroz najdublji kanjon Evrope — uranjanje u tišinu, borove šume i tirkiznu reku.",
    longDescription: "Rafting rekom Tarom kroz kanjon dubok do 1.333 metra predstavlja susret sa UNESCO zaštićenom divljinom. Stara tradicija splavarenja prerasla je u vrhunsku ekološku avanturu gde kristalna tirkizna voda i visoke krečnjačke litice donose potpuni digitalni detoks i povratak ritmu prirode.",
    location: "Kanjon Tare"
  },
  "101": {
    title: "Nišville džez festival",
    shortDescription: "Vrhunski svetski džez u spoju sa najboljom južnosrpskom kuhinjom i vinima unutar osmanske tvrđave.",
    longDescription: "Nišville je prestižni međunarodni džez festival koji spaja svetske muzičare sa bogatom gastronomijom i vinarstvom juga Srbije. Održava se među kamenim bedemima Niške tvrđave, nudeći opuštenu, otmenu letnju atmosferu pod otvorenim nebom za ljubitelje muzike, kulture i dobre trpeze.",
    location: "Niška tvrđava"
  }
};

export const ZH_REPAIRS: Record<string, TranslationRecord> = {
  "12": {
    title: "巴尼斯卡岩观景台 (Banjska Stena)",
    shortDescription: "在塔拉国家公园俯瞰翡翠般德里纳河峡谷的塞尔维亚最壮丽全景。",
    longDescription: "海拔1,065米的巴尼斯卡岩观景台提供俯瞰深达1,000米的德里纳河峡谷与佩鲁查茨湖的震撼视角。步道穿越第三纪活化石——塞尔维亚云杉的茂密森林，清晨山雾与石灰岩绝壁交织出欧洲最纯净的荒野画卷。",
    location: "塔拉国家公园"
  },
  "13": {
    title: "魔鬼城 (Đavolja Varoš)",
    shortDescription: "由二百余座风化奇石柱组成的自然奇观，萦绕着古老的民间传说。",
    longDescription: "魔鬼城由202座高2至15米的安山岩土柱构成，历经数千年火山凝灰岩选择性侵蚀而成。景区内还有两处pH值低至1.5的强酸性矿泉“魔鬼之水”与“红泉”，将罕见地质奇观与巴尔干古老传说融为一体。",
    location: "库尔舒姆利亚"
  },
  "16": {
    title: "菲利克斯·罗慕利亚纳 (Gamzigrad)",
    shortDescription: "罗马皇帝伽列里乌斯兴建的联合国教科文组织世界遗产宫殿，以精美马赛克闻名。",
    longDescription: "位于加姆齐格勒的菲利克斯·罗慕利亚纳是罗马皇帝伽列里乌斯（293–311年）为其退隐所建、并以母亲罗慕拉命名的皇宫遗址。宏伟的20座防御塔楼与《狄俄尼索斯》等地面马赛克展现了罗马帝国晚期工艺的巅峰。",
    location: "加姆齐格勒，扎耶查尔"
  },
  "17": {
    title: "维米纳西姆考古公园 (Viminacium)",
    shortDescription: "古罗马行省首府遗址，珍藏古罗马沉船与百万年前的猛犸象化石。",
    longDescription: "维米纳西姆曾是罗马帝国上默西亚行省首府及第七克劳狄军团驻地，鼎盛时期人口达四万。园区完整呈现古罗马圆形剧场、地暖浴场、陵墓，以及出土于地下27米处的“维卡”猛犸象化石公园。",
    location: "科斯托拉茨，波扎雷瓦茨"
  },
  "18": {
    title: "铁门峡谷 (Đerdap Gorge)",
    shortDescription: "欧洲最长的河流大峡谷，多瑙河冲破山脉、交汇罗马遗迹与壮阔山河的天然门户。",
    longDescription: "铁门峡谷是多瑙河切穿喀尔巴阡山脉与巴尔干山脉形成的欧洲最大河谷，包含四段峡谷与三座盆地。这里曾是罗马帝国边墙，崖壁保留着公元100年的图拉真铭牌，最窄处河面仅150米而水深达90米。",
    location: "戈卢巴茨 – 多尼米拉诺瓦茨"
  },
  "19": {
    title: "戈卢巴茨要塞 (Golubac Fortress)",
    shortDescription: "扼守多瑙河铁门入口的巴尔干最雄伟中世纪河防城堡之一。",
    longDescription: "始建于14世纪的戈卢巴茨要塞矗立在铁门峡谷咽喉，由十座石塔与巍峨城墙相连，曾为塞尔维亚、匈牙利与奥斯曼帝国反复争夺。经2019年全面修缮后，已成为俯瞰多瑙河历史的典范级文化公园。",
    location: "戈卢巴茨"
  },
  "20": {
    title: "勒潘斯基维尔遗址 (Lepenski Vir)",
    shortDescription: "距今8,000余年的欧洲最重要中石器时代考古遗址，拥有神秘的鱼面人像石雕。",
    longDescription: "1967年由考古学家德拉戈斯拉夫·斯雷约维奇发现，勒潘斯基维尔是世界上最古老的规划聚落之一（公元前9500–6000年）。梯形房屋基址与欧洲最早的纪念性砂岩人面鱼身雕像在现代化玻璃展馆中诉说着多瑙河史前文明的起源。",
    location: "多尼米拉诺瓦茨附近"
  },
  "21": {
    title: "弗鲁什格拉山 (Fruška Gora)",
    shortDescription: "伏伊伏丁那的“圣山”，融合静谧森林疗愈、16座东正教修道院与精品酒庄。",
    longDescription: "弗鲁什格拉山是塞尔维亚北部的自然与精神圣地，山间隐藏着自奥斯曼时期守护民族记忆的16座修道院。如今这里荟萃精品酒庄、森林徒步小径与修道院蜂蜜，是1至3日静心度假的优雅之选。",
    location: "弗鲁什格拉国家公园"
  },
  "22": {
    title: "莫克拉戈拉 (Mokra Gora)",
    shortDescription: "塞尔维亚最具电影感的山谷胜地，传奇“萨尔干8字铁路”与传统木屋建筑所在地。",
    longDescription: "莫克拉戈拉带来穿越巴尔干群山的怀旧旅程。其核心是呈“8”字形盘山穿隧的窄轨蒸汽火车“萨尔干8字铁路”，与著名导演埃米尔·库斯图里卡打造的木头村共同构筑起山野文化与工业遗产交融的独特风景。",
    location: "兹拉蒂博尔地区"
  },
  "25": {
    title: "拉雅茨石砌酒窖村 (Rajačke Pimnice)",
    shortDescription: "塞尔维亚东部由270余座18世纪石头酒窖组成的独特葡萄酒文化遗产村落。",
    longDescription: "拉雅茨酒窖村建于18世纪中叶至20世纪初，当地村民以砂岩与橡木专筑石屋用于陈酿美酒。毗邻刻有太阳图腾的古老石墓，此地以珍稀本土品种黑香葡萄（Crna Tamjanika）展现最纯正的巴尔干风土。",
    location: "内戈廷附近"
  },
  "26": {
    title: "斯塔拉山脉 (Stara Planina)",
    shortDescription: "塞尔维亚保存最原始的高山秘境之一，拥有苍茫荒野、飞瀑奇观与古老牧羊传统。",
    longDescription: "斯塔拉山脉坐拥塞尔维亚最高峰米乔尔峰（2,169米）、石头村戈斯图沙与冬日凝成冰墙的图帕维察瀑布（25米）。远离喧嚣的群山保留着皮罗特高原的牧羊文化、高山奶酪与草药采摘传统，是真正的静谧荒野。",
    location: "塞尔维亚东南部"
  },
  "27": {
    title: "Homa 餐厅",
    shortDescription: "贝尔格莱德现代精致餐饮先驱，在极简雅致空间中以当代技法诠释本土风土。",
    longDescription: "位于多尔乔尔街区的 Homa 由主厨菲利普·奇里奇掌舵，是米其林指南首批推荐的塞尔维亚餐厅之一。纯白极简美学将全部焦点留给8道或12道品鉴菜单，把曼加利察猪与森林松露等本土食材升华为精致现代佳肴。",
    location: "贝尔格莱德，多尔乔尔"
  },
  "29": {
    title: "卡莱梅格丹露台餐厅 (Kalemegdanska Terasa)",
    shortDescription: "在贝尔格莱德要塞古老城墙内，伴随日落、爵士乐与萨瓦河多瑙河交汇全景共进晚餐。",
    longDescription: "坐落于15世纪津丹城门旁的卡莱梅格丹露台餐厅数十年来一直是贝尔格莱德优雅社交地标。法式精致料理、大战争岛与双河交汇的辽阔景致，以及入夜后的现场爵士乐，共同重现战间期贝尔格莱德的迷人风华。",
    location: "贝尔格莱德，卡莱梅格丹"
  },
  "30": {
    title: "木头村 (Drvengrad / Küstendorf)",
    shortDescription: "导演埃米尔·库斯图里卡打造的艺术木屋山村，融合传统木构、怀旧情怀与电影文化。",
    longDescription: "坐落于梅查夫尼克山丘的木头村最初为2004年电影《生命是个奇迹》而建。村中包括圣萨瓦教堂与精品影院在内的所有木结构建筑皆移建自古老农舍，每年举办的库斯图里卡国际电影节更吸引全球影人齐聚山间。",
    location: "莫克拉戈拉"
  },
  "32": {
    title: "塔拉国家公园 (Tara National Park)",
    shortDescription: "塞尔维亚首屈一指的森林疗愈与清新空气胜地，拥有苍翠松林、德里纳峡谷与巴尼斯卡岩。",
    longDescription: "塔拉国家公园是植物学家潘契奇于1875年发现的“活化石”塞尔维亚云杉的故乡，涵盖深达千米的德里纳峡谷与棕熊栖息地。远离大众喧嚣的森林生态使这里成为欧洲生物多样性宝库与深度放松身心的理想之所。",
    location: "塞尔维亚西部"
  },
  "33": {
    title: "三帽酒馆 (Tri Šešira)",
    shortDescription: "贝尔格莱德最古老、最具代表性的传统餐厅之一，自1864年起在波西米亚街区延续老城风韵。",
    longDescription: "创立于1864年的三帽酒馆坐落于鹅卵石铺就的斯卡达利亚街，是老贝尔格莱德社交与美食仪式的守护者。在悠扬的传统弦乐伴奏下，奉上慢炖塞尔维亚浓汤与炭火烤肉，曾接待众多世界名流。",
    location: "贝尔格莱德，斯卡达利亚"
  },
  "34": {
    title: "苏博蒂察与帕利奇湖 (Subotica & Palić)",
    shortDescription: "典雅的中欧风情重镇，以绚丽匈牙利新艺术建筑与历史悠久的湖畔度假胜地闻名。",
    longDescription: "苏博蒂察是欧洲匈牙利新艺术（分离派）建筑之都，赖希勒宫与饰以乔尔奈陶瓷的市政厅美轮美奂。毗邻的帕利奇湖早在1880年便举办过帕利奇运动会，与当地“沙地之酒”共同演绎迷人的中欧多元文化。",
    location: "伏伊伏丁那北部"
  },
  "36": {
    title: "柯瓦奇察素人艺术 (Kovačica Naïve Art)",
    shortDescription: "巴纳特斯洛伐克社群享誉国际的民间艺术流派，以绚丽梦幻的乡村画卷令藏家倾心。",
    longDescription: "自20世纪40年代起，柯瓦奇察的斯洛伐克社群孕育了独树一帜的素人画派。代表画家苏珊娜·哈卢波娃曾获联合国儿童基金会嘉奖，明丽色彩与质朴田园叙事至今保持着真实纯粹的艺术生命力。",
    location: "南巴纳特地区"
  },
  "37": {
    title: "Ambar 餐厅",
    shortDescription: "萨瓦河畔的现代巴尔干小盘料理，以国际化精致手法呈现卡伊马克奶皮与创意烤肉等地域风味。",
    longDescription: "位于历史悠久的红砖建筑群 Beton Hala 内，Ambar 凭借备受赞誉的“巴尔干塔帕斯”分享理念重新诠释阿伊瓦尔辣椒酱、卡伊马克与传统烤肉，并搭配精品塞尔维亚葡萄酒与40余款高端拉基亚果酒。",
    location: "贝尔格莱德，Beton Hala"
  },
  "41": {
    title: "Humska 雪茄品鉴俱乐部",
    shortDescription: "坐落于静谧街区的私密高端会所，专供世界名贵雪茄与珍稀烈酒。",
    longDescription: "位于贝尔格莱德优雅社区的私密雪茄酒廊，甄选全球顶级手工雪茄、陈年干邑与稀有威士忌，营造低调沉稳的高端社交体验。",
    location: "贝尔格莱德，森雅克"
  },
  "42": {
    title: "Salon 1905 餐厅",
    shortDescription: "坐落于历史地标 Geozavod 大楼的华美精致餐厅，将王室美学与经典欧陆厨艺融为一体。",
    longDescription: "Salon 1905 位于建于1907–1910年的新艺术与学院派杰作贝尔格莱德合作社大楼内，大理石、青铜与金箔构筑出巴尔干最雍容的用餐殿堂。主厨以有机本土食材结合正统欧陆技法，重现20世纪初贝尔格莱德美好年代的自信风采。",
    location: "贝尔格莱德，萨瓦马拉"
  },
  "44": {
    title: "斯罗格伊诺露天民俗博物馆 (Sirogojno)",
    shortDescription: "真实保存19世纪山地乡村生活的露天民俗村，亦是传奇手工羊毛针织传统的发源地。",
    longDescription: "斯罗格伊诺“老村”博物馆汇集40余座拥有约150年历史的原始迪纳拉式木屋，生动再现兹拉蒂博尔山地建筑与生活。此地同时诞生了20世纪70年代风靡巴黎时尚界的“斯罗格伊诺针织风格”，见证手工艺的绵延传承。",
    location: "兹拉蒂博尔地区"
  },
  "45": {
    title: "尼什要塞 (Niš Fortress)",
    shortDescription: "矗立于君士坦丁大帝故乡、建于古罗马遗址之上的传奇奥斯曼石砌城堡。",
    longDescription: "现存1723年奥斯曼城墙建于古罗马奈苏斯与拜占庭遗迹之上，城内保留16世纪巴利贝格清真寺、古罗马碑铭廊与土耳其浴室。如今这座历史要塞每年夏季化身为国际知名的尼什维尔爵士音乐节舞台。",
    location: "塞尔维亚南部，尼什"
  },
  "46": {
    title: "雷萨瓦洞穴 (Resava Cave)",
    shortDescription: "巴尔干最精美且易于探访的溶洞系统之一，拥有历经数千万年形成的壮观方解石厅堂。",
    longDescription: "1962年发现的雷萨瓦洞穴全长4.5公里，向游客开放800米灯光步道。历经8,000万年形成的红白方解石钟乳与恒温7°C的地下世界令人叹为观止，常与邻近的马纳西亚修道院组成极具深度的文化自然一日游。",
    location: "塞尔维亚中东部"
  },
  "47": {
    title: "Comunale 意式河畔餐厅",
    shortDescription: "贝尔格莱德萨瓦河畔的都会活力地标，将地中海美食与 Beton Hala 工业美学融为一体。",
    longDescription: "坐落于红砖河岸仓库 Beton Hala，Comunale 是贝尔格莱德工业风餐饮的开创者。长桌共享理念搭配精致意大利与亚得里亚海风味——慢发酵披萨与新鲜海鲜——成为城市创意与商界人士日落相聚的热门之选。",
    location: "贝尔格莱德，Beton Hala"
  },
  "48": {
    title: "拉扎列夫大峡谷 (Lazarev Canyon)",
    shortDescription: "塞尔维亚最原始深邃的峡谷之一，以茂密森林与陡峭石灰岩绝壁吸引真正的荒野探索者。",
    longDescription: "拉扎列夫大峡谷是塞尔维亚东部最深最长的峡谷，4.5公里近乎垂直的石灰岩崖壁间隐藏着70余座洞穴，包括奥斯曼时期义士避难的拉扎列娃洞穴。未经商业化的原始地貌带来彻底远离尘嚣的沉浸体验。",
    location: "博尔附近"
  },
  "52": {
    title: "皮罗特山地美食 (Pirot Gastronomy)",
    shortDescription: "塞尔维亚东南部纯正山地饮食传统，以陈年奶酪、慢烤羊肉与著名皮罗特挂毯文化闻名。",
    longDescription: "皮罗特不仅孕育了列入联合国非遗的皮罗特手工地毯，更拥有受地理标志保护的“熨平香肠”（Peglana kobasica）与陈年卡奇卡瓦利奶酪。慢工细作的牧区风味展现出巴尔干风土最深厚的手工诚意。",
    location: "塞尔维亚东南部"
  },
  "54": {
    title: "圣萨瓦大教堂 (Temple of Saint Sava)",
    shortDescription: "世界最大的东正教教堂之一与现代塞尔维亚的精神象征，拥有震撼人心的金色马赛克穹顶。",
    longDescription: "位于弗拉查尔高地的圣萨瓦大教堂中央穹顶高达70米。由尼古拉·穆欣主导完成的15,000平方米室内金色马赛克堪称基督教史上最宏大的镶嵌工程之一，地下圣殿亦以大理石与金箔熠熠生辉。",
    location: "贝尔格莱德，弗拉查尔"
  },
  "55": {
    title: "舒马迪亚葡萄酒之路 (Wine Routes of Šumadija)",
    shortDescription: "塞尔维亚最具活力的现代葡萄酒产区，连绵丘陵、精品酒庄与本土葡萄复兴交相辉映。",
    longDescription: "素有“塞尔维亚托斯卡纳”之称的舒马迪亚正引领着精品酿酒复兴。亚历山德罗维奇与拉多瓦诺维奇等酒庄传承20世纪20年代奥普莱纳茨皇家酒窖传统，在石灰岩缓坡上酿造出众的长相思、雷司令与本土普罗库帕茨红酒。",
    location: "塞尔维亚中部"
  },
  "56": {
    title: "奥普莱纳茨与皇家陵寝 (Oplenac)",
    shortDescription: "现代塞尔维亚的王朝之心，山顶白色大理石教堂内藏欧洲最恢弘的中世纪壁画马赛克殿堂。",
    longDescription: "由国王彼得一世·卡拉乔尔杰维奇兴建的圣乔治教堂与皇家陵寝矗立于托波拉山顶。教堂内部由逾4,000万块15,000种色调的彩色玻璃马赛克拼成725幅画作，忠实再现塞尔维亚中世纪修道院最珍贵的湿壁画瑰宝。",
    location: "塞尔维亚中部，托波拉"
  },
  "57": {
    title: "科帕奥尼克高山度假区 (Kopaonik)",
    shortDescription: "塞尔维亚顶级高山度假胜地，“太阳之山”四季皆宜滑雪、徒步与高端康养。",
    longDescription: "科帕奥尼克因年均160天晴朗日照而被称为“太阳之山”。这里曾是中世纪矿业重镇，如今汇聚高标准滑雪道、国家公园生态步道与精品度假酒店，将阿尔卑斯式度假品质与巴尔干热情美食完美融合。",
    location: "塞尔维亚南部"
  },
  "58": {
    title: "老泽蒙河畔酒馆 (Kafanas of Old Zemun)",
    shortDescription: "在老泽蒙迷人的奥匈风情中体验地道多瑙河畔餐饮、传统鱼汤与坦布里察弦乐。",
    longDescription: "老泽蒙保留着鲜明的哈布斯堡风貌，多瑙河堤岸的传统酒馆世代相传着老城民谣与地道多瑙河鱼汤。在1896年建成的加尔多什千年塔映衬下，落日微风与悠扬琴声勾勒出从容典雅的中欧—巴尔干河岸时光。",
    location: "贝尔格莱德，泽蒙"
  },
  "62": {
    title: "沙皇沼泽湿地 (Carska Bara)",
    shortDescription: "巴尔干最丰饶的湿地生态系统之一，潘诺尼亚平原水道间数百种珍稀鸟类的庇护所。",
    longDescription: "位于贝盖伊河与蒂萨河交汇处的沙皇沼泽是《拉姆萨尔公约》保护湿地，栖息着逾250种鸟类，包括紫鹭与白尾海雕。乘船静静滑行于老贝盖伊河芦苇水道，在静谧自然节奏中彻底舒缓都市疲惫。",
    location: "兹雷尼亚宁附近"
  },
  "63": {
    title: "精品手工拉基亚酒厂 (Boutique Rakija)",
    shortDescription: "探索塞尔维亚手工果酒复兴之旅，拜访专注风土的家族李子、榅桲与杏子蒸馏酒厂。",
    longDescription: "塞尔维亚精品拉基亚运动宛如巴尔干的单一麦芽威士忌文化，家族酒厂甄选本土红兰卡李子与威廉姆斯梨，在塞尔维亚橡木桶中陈酿出层次丰富的矿物质与香草气息，展现水果炼金术般的待客之道。",
    location: "塞尔维亚多地"
  },
  "67": {
    title: "皮罗特基里姆手工地毯工坊",
    shortDescription: "入选联合国教科文组织人类非物质文化遗产——立式木织机手工编织的标志性几何挂毯。",
    longDescription: "皮罗特基里姆采用当地高山羊毛与天然染料，在立式织机上以无背衬双面工艺织就95种经典纹样与122种寓意图腾。昔日曾作外交国礼赠予君王，如今在“女士之心”等工坊中续写巴尔干纺织艺术的辉煌。",
    location: "塞尔维亚东南部，皮罗特"
  },
  "70": {
    title: "古恰小号音乐节圣地 (Guča)",
    shortDescription: "全球规模最大的铜管乐队盛会，一场酣畅淋漓的巴尔干灵魂与小号炫技狂欢。",
    longDescription: "古恰是巴尔干铜管乐的非官方世界之都，起源于19世纪军乐传统，融汇奔放深情的吉普赛即兴演奏。每年吸引逾五十万乐迷齐聚小镇，在炽热号声与传统美食中感受巴尔干最炽烈的生命力。",
    location: "塞尔维亚西南部，古恰"
  },
  "72": {
    title: "伏伊伏丁那传统农庄 (Vojvodina Salaš)",
    shortDescription: "潘诺尼亚平原上的极致“慢食”体验，在19世纪历史农庄中享受数小时悠然盛宴。",
    longDescription: "萨拉什农庄是伏伊伏丁那的精神与美食脊梁，如 Salaš 137 等经典庄园完整保留了19世纪平原乡村生活方式。慢烤罂粟籽鸭、手工果卷、佳酿与悠扬的坦布里察琴声交织出远离城市喧嚣的田园诗意。",
    location: "诺维萨德周边 / 伏伊伏丁那"
  },
  "75": {
    title: "塔拉森林疗愈与巴尼斯卡岩徒步",
    shortDescription: "巴尔干最治愈的轻徒步路线之一，穿出茂密松林瞬间豁然俯瞰德里纳大峡谷。",
    longDescription: "巴尼斯卡岩步道堪称“森林浴”典范，穿行于第三纪活化石塞尔维亚云杉林间，终点矗立于深达千米的德里纳河峡谷之上。路线平缓易行却拥有高山荒野般的宏阔视野，带来彻底的身心舒缓。",
    location: "塔拉国家公园"
  },
  "76": {
    title: "德里纳河舒缓漂流与河畔木屋",
    shortDescription: "低强度轻柔漂流体验，沉浸于翡翠峡谷风光与清凉山泉河水之中。",
    longDescription: "德里纳河轻漂流不追求惊险刺激，而专注于静享峡谷的翡翠宁静。沿途经过建于1968年的世界著名地标“岩石上的小屋”，在私人木筏上品尝烤河鳟与果酒，感受欧洲最纯净河流的从容慢时光。",
    location: "塞尔维亚西部 / 德里纳河"
  },
  "77": {
    title: "杜米托尔山与黑湖延伸之旅",
    shortDescription: "联合国教科文组织保护地内的冰川湖泊、舒缓徒步与雄奇石灰岩群峰。",
    longDescription: "位于黑山北部的杜米托尔国家公园与塞尔维亚西部行程相得益彰，拥有被誉为“山之眼”的18座冰川湖，其中黑湖最为标志性；跨越峡谷的1940年塔拉河拱桥更添建筑与历史震撼。",
    location: "黑山北部"
  },
  "78": {
    title: "弗鲁什格拉山电动单车葡萄酒之路",
    shortDescription: "骑行于林荫小道与葡萄园之间，将轻松户外运动与修道院、葡萄酒文化优雅结合。",
    longDescription: "电动单车路线串联弗鲁什格拉“圣山”的16座修道院与以传奇香料酒贝尔梅特闻名的精品酒庄。平整的森林道路与葡萄园小径让旅人在轻松骑行中尽享北塞尔维亚最精致的户外美酒与历史之旅。",
    location: "弗鲁什格拉地区"
  },
  "79": {
    title: "德里纳河私人漂流盛宴",
    shortDescription: "定制私人木筏穿梭于翡翠大峡谷，尽享清凉河泳与水上现烹午餐。",
    longDescription: "区别于热闹的公共节庆，私人德里纳河木筏体验在深达千米的峡谷中营造纯粹静谧的水上时光。配备漂浮厨房与碧水畅游停靠点，在满目苍翠中远离都市快节奏。",
    location: "巴伊纳巴什塔 / 德里纳河"
  },
  "80": {
    title: "阿达齐甘利亚湖畔户外生活",
    shortDescription: "贝尔格莱德的城市户外运动绿洲：环湖骑行、皮划艇、桨板与林间漫步。",
    longDescription: "被誉为“贝尔格莱德之海”的阿达齐甘利亚是萨瓦河畔的蓝旗半岛，拥有7公里人工湖、9公里沙滩与茂密林荫步道。无论是晨间皮划艇还是林间慢跑，都能在市中心即刻开启焕活身心的自然时光。",
    location: "贝尔格莱德"
  },
  "81": {
    title: "卡布拉尔铁道攀登 — 轻度垂直探险",
    shortDescription: "适合初学者的安全铁索攀岩路线，饱览奥夫查尔—卡布拉尔峡谷的壮阔全景。",
    longDescription: "卡布拉尔铁道攀登沿着“塞尔维亚圣山”石灰岩峭壁铺设，俯瞰西摩拉瓦河蜿蜒曲流与峡谷间十座中世纪修道院。可控的垂直挑战兼具历史人文与自然壮景，结束后正宜前往邻近奥夫查尔温泉舒缓身心。",
    location: "奥夫查尔—卡布拉尔峡谷"
  },
  "82": {
    title: "兹拉蒂博尔高原骑马体验",
    shortDescription: "策马漫步于连绵高山牧场、苍翠松林与宁静乡间古道。",
    longDescription: "海拔900至1,100米的兹拉蒂博尔高原拥有悠久马术传统。定制骑马路线避开商业中心，沿着历史村落小径穿梭于开阔草甸与松林之间，在“天然氧吧”微气候中感受舒缓优雅的山地风情。",
    location: "兹拉蒂博尔地区"
  },
  "83": {
    title: "铁门多瑙河骑行路线",
    shortDescription: "沿多瑙河骑行穿越塞尔维亚境内的 EuroVelo 6 壮观河谷路段。",
    longDescription: "路线途经中世纪城堡、史前考古遗址与沿河绝壁隧道，全景式领略欧洲最雄伟多瑙河峡谷的地理奇观。",
    location: "铁门走廊"
  },
  "84": {
    title: "贝尔格莱德要塞日落皮划艇",
    shortDescription: "在水面静心划行，仰望双河交汇、水上俱乐部与古老要塞城墙的日落余晖。",
    longDescription: "在萨瓦河与多瑙河交汇处划皮划艇，以独特视角仰望贝尔格莱德两千年历史。穿行于18世纪卡莱梅格丹城墙与亮灯的胜利者雕像之下，在波光与暮色中享受城市里难得的冥想式宁静。",
    location: "贝尔格莱德，双河交汇处"
  },
  "85": {
    title: "塔拉河大峡谷漂流 (Splavarenje Tarom)",
    shortDescription: "在欧洲最深峡谷中体验漂流与放排，步入静谧松林与绿松石般的澄澈河水。",
    longDescription: "在深达1,333米的联合国教科文组织保护峡谷中顺塔拉河而下，源自古老放木传统的“Splavarenje”已化身为顶级生态探险。绿松石般的清澈河水与巍峨石灰岩峭壁带来彻底远离数字喧嚣的纯净洗礼。",
    location: "塔拉大峡谷地区"
  },
  "101": {
    title: "尼什维尔爵士音乐节 (Nišville)",
    shortDescription: "在奥斯曼古堡石墙之间，品味世界级现场爵士乐与塞尔维亚南部精致佳肴美酒。",
    longDescription: "尼什维尔爵士音乐节将国际顶尖爵士演出与塞尔维亚南部浓郁美食及葡萄酒文化巧妙结合。在尼什要塞温暖灯光与古老城墙环抱中，带来从容优雅、令人难忘的夏夜艺术与味蕾盛宴。",
    location: "尼什要塞"
  }
};

export const DE_REPAIRS: Record<string, TranslationRecord> = {
  "2": {
    title: "Kloster Manasija",
    shortDescription: "Wehrhafte Klosteranlage aus dem frühen 15. Jahrhundert mit elf mächtigen Türmen, berühmt für die Resava-Schreibschule und mittelalterliche Fresken.",
    longDescription: "Zwischen 1407 und 1418 von Despot Stefan Lazarević gegründet, bildet Manasija (Resava) den Höhepunkt der Morava-Architekturschule. Elf massive Wehrtürme umgeben die Dreifaltigkeitskirche mit ihren herausragenden Fresken der Heiligen Krieger. Jahrzehntelang bewahrte die Resava-Schreibschule hier bedeutende Handschriften als geistiges Zentrum des Balkans.",
    location: "Despotovac"
  },
  "12": {
    title: "Aussichtspunkt Banjska Stena",
    shortDescription: "Serbiens dramatischstes Panorama hoch über der smaragdgrünen Drina-Schlucht im Nationalpark Tara.",
    longDescription: "Auf 1.065 Metern Höhe eröffnet Banjska Stena einen atemberaubenden Tiefblick in den bis zu 1.000 Meter tiefen Drina-Canyon und auf den Perućac-See. Der Weg führt durch dichte Wälder der endemischen Pančić-Fichte, eines lebenden Fossils aus dem Tertiär.",
    location: "Nationalpark Tara"
  },
  "13": {
    title: "Đavolja Varoš (Teufelsstadt)",
    shortDescription: "Ein Naturwunder aus über 200 durch Erosion geformten Erd- und Steinpyramiden, umwoben von alten Legenden.",
    longDescription: "Đavolja Varoš umfasst 202 bis zu 15 Meter hohe Andesit-Pfeiler, die durch Jahrtausende selektiver Erosion vulkanischen Tuffs entstanden sind. Zwei extrem saure Mineralquellen (pH 1,5) und die Sage der versteinerten Hochzeitsgäste machen diesen Ort zu einem einzigartigen geologischen Erlebnis.",
    location: "Kuršumlija"
  },
  "16": {
    title: "Felix Romuliana (Gamzigrad)",
    shortDescription: "UNESCO-geschützter Kaiserpalast des römischen Imperators Galerius mit meisterhaften Bodenmosaiken.",
    longDescription: "Felix Romuliana diente Kaiser Galerius (293–311 n. Chr.) als Altersresidenz und trägt den Namen seiner Mutter Romula. Die mächtige Festungsanlage mit 20 Türmen, zwei Tempeln und herausragenden spätantiken Mosaiken wie dem Dionysos-Mosaik zählt zu den bedeutendsten Römerstätten Europas.",
    location: "Gamzigrad, Zaječar"
  },
  "17": {
    title: "Archäologischer Park Viminacium",
    shortDescription: "Antike römische Provinzhauptstadt mit erhaltenen Flussschiffen und einem Millionen Jahre alten Mammutskelett.",
    longDescription: "Viminacium war Hauptstadt der römischen Provinz Moesia Superior und Legionslager der Legio VII Claudia mit einst 40.000 Einwohnern. Neben Amphitheater, Thermen und Mausoleum begeistert der Mammut-Park mit dem in 27 Metern Tiefe entdeckten Skelett des Mammuts Vika.",
    location: "Kostolac, Požarevac"
  },
  "18": {
    title: "Đerdap-Schlucht (Eisernes Tor)",
    shortDescription: "Europas längster Flussdurchbruch — eine gewaltige Natur- und Kulturlandschaft zwischen Römischem Limes und Donau.",
    longDescription: "In der Đerdap-Schlucht bricht sich die Donau ihren Weg zwischen Karpaten und Balkangebirge durch vier Schluchten und drei Becken. Die in den Fels gemeißelte Tabula Traiana (100 n. Chr.) erinnert an die römische Reichsgrenze, während der Fluss sich am Kessel auf 150 Meter verengt und 90 Meter Tiefe erreicht.",
    location: "Golubac – Donji Milanovac"
  },
  "19": {
    title: "Festung Golubac",
    shortDescription: "Eine der eindrucksvollsten mittelalterlichen Flussfestungen des Balkans am Eingang zum Eisernen Tor.",
    longDescription: "Die aus dem 14. Jahrhundert stammende Festung Golubac wacht mit zehn durch wuchtige Mauern verbundenen Türmen über die Donau. Jahrhundertelang zwischen Serben, Ungarn und Osmanen umkämpft und 2019 umfassend restauriert, bildet sie heute einen erstklassigen historischen Park.",
    location: "Golubac"
  },
  "20": {
    title: "Lepenski Vir",
    shortDescription: "Europas bedeutendste mesolithische Ausgrabungsstätte mit 8.000 Jahre alten Siedlungsstrukturen und rätselhaften Steinskulpturen.",
    longDescription: "Die 1967 von Dragoslav Srejović entdeckte Kultur von Lepenski Vir (9500–6000 v. Chr.) gilt als älteste geplante Siedlung der Welt. Trapezförmige Hausgrundrisse und monumentale fischähnliche Sandsteinskulpturen werden in einem lichtdurchfluteten modernen Museum direkt über der Originalstätte bewahrt.",
    location: "Nahe Donji Milanovac"
  },
  "21": {
    title: "Fruška Gora",
    shortDescription: "Der „Heilige Berg“ der Vojvodina verbindet erholsame Wälder mit 16 orthodoxen Klöstern und feinen Weingütern.",
    longDescription: "Die Fruška Gora im Norden Serbiens bewahrte über Jahrhunderte durch ihre Klöster das serbische Kulturerbe. Heute lädt das grüne Mittelgebirge mit Boutique-Weingütern, ruhigen Waldwegen und Klosterhonig zu entspannten 1- bis 3-tägigen Auszeiten ein.",
    location: "Nationalpark Fruška Gora"
  },
  "22": {
    title: "Mokra Gora",
    shortDescription: "Serbiens filmreifste Gebirgslandschaft mit der legendären Museumsbahn Šargan-Acht und traditioneller Holzarchitektur.",
    longDescription: "Mokra Gora entführt auf eine nostalgische Reise durch die westserbischen Berge. Herzstück ist die Schmalspurbahn Šarganska osmica, die sich in Form einer Acht durch Tunnel und steile Hänge windet — ergänzt durch die unverwechselbare Holzarchitektur des Dorfes Drvengrad.",
    location: "Bezirk Zlatibor"
  },
  "25": {
    title: "Rajačke Pimnice (Steinkellerdorf)",
    shortDescription: "Einzigartiges Weindorf aus über 270 Steinkellern des 18. Jahrhunderts mit ursprünglicher Weintradition in Ostserbien.",
    longDescription: "Die Rajačke Pimnice wurden vom 18. bis frühen 20. Jahrhundert ausschließlich zur Weinreifung aus lokalem Sandstein und Eichenholz errichtet. Gemeinsam mit dem historischen Friedhof voller Sonnensymbole und der seltenen Rebsorte Crna Tamjanika bieten sie ein unverfälschtes Weinerlebnis.",
    location: "Nahe Negotin"
  },
  "26": {
    title: "Stara Planina (Balkangebirge)",
    shortDescription: "Eines der ursprünglichsten Gebirge Serbiens mit weiter Wildnis, Wasserfällen und lebendiger Hirtenkultur.",
    longDescription: "Die Stara Planina beherbergt den Midžor (2.169 m), das Steindorf Gostuša und eindrucksvolle Wasserfälle wie Tupavica (25 m). Abseits städtischer Hektik bietet das Gebirge unverfälschte Natur, Bergkäse aus der Region Pirot, Wildkräuter und tiefe Stille.",
    location: "Südostserbien"
  },
  "27": {
    title: "Restaurant Homa",
    shortDescription: "Belgrads Pionier der modernen Spitzenküche — minimalistisches Ambiente mit regionalen Produkten und zeitgenössischer Technik.",
    longDescription: "Unter Küchenchef Filip Ćirić setzt das Homa im Viertel Dorćol Maßstäbe für die moderne serbische Gastronomie. In puristischem Weiß stehen 8- oder 12-Gänge-Menüs im Mittelpunkt, die Mangalica-Schwein und Waldtrüffel meisterhaft veredeln und früh vom Guide Michelin empfohlen wurden.",
    location: "Dorćol, Belgrad"
  },
  "29": {
    title: "Kalemegdanska Terasa",
    shortDescription: "Abendessen bei Sonnenuntergang und Jazz inmitten der Belgrader Festung mit Blick auf den Zusammenfluss von Save und Donau.",
    longDescription: "Nahe dem Zindan-Tor aus dem 15. Jahrhundert gelegen, verbindet die Kalemegdanska Terasa seit Jahrzehnten französisch inspirierte Küche mit dem Blick über die Große Kriegsinsel und das Wasserpanorama. Live-Jazz am Abend lässt die Eleganz des Belgrads der Zwischenkriegszeit aufleben.",
    location: "Kalemegdan, Belgrad"
  },
  "30": {
    title: "Drvengrad (Küstendorf)",
    shortDescription: "Das von Regisseur Emir Kusturica geschaffene künstlerische Holzdorf vereint ländliche Architektur, Kino und Gebirgskultur.",
    longDescription: "Drvengrad auf dem Hügel Mećavnik entstand 2004 als Gesamtkunstwerk für den Film „Das Leben ist ein Wunder“. Sämtliche Holzhäuser, die Kirche und das Boutique-Kino wurden aus historischen Bauernhäusern gerettet und bilden alljährlich die Kulisse des internationalen Küstendorf-Filmfestivals.",
    location: "Mokra Gora"
  },
  "32": {
    title: "Nationalpark Tara",
    shortDescription: "Serbiens führendes Wald- und Höhenziel für klare Luft, dichte Kiefernwälder, Drina-Canyon und Banjska Stena.",
    longDescription: "Der Nationalpark Tara schützt die endemische Pančić-Fichte, 1.000 Meter tiefe Schluchten der Drina und ein wichtiges Rückzugsgebiet des Braunbären. Fernab vom Massentourismus bietet Tara reine Luft und einen nachhaltigen Rückzug in europäische Bergwildnis.",
    location: "Westserbien"
  },
  "33": {
    title: "Tri Šešira (Drei Hüte)",
    shortDescription: "Eines der ältesten und bekanntesten Traditionslokale Belgrads im Bohème-Viertel Skadarlija seit 1864.",
    longDescription: "Seit 1864 bewahrt das Tri Šešira im kopfsteingepflasterten Viertel Skadarlija die geselligen Tischrituale des alten Belgrad. Bei kräftigen Eintöpfen, Grillspezialitäten und akustischer Altstadtmusik (Starogradska) trafen sich hier Generationen von Künstlern und Staatsgästen.",
    location: "Skadarlija, Belgrad"
  },
  "34": {
    title: "Subotica & Palić",
    shortDescription: "Elegante mitteleuropäische Kulturlandschaft mit ungarischem Jugendstil und historischem Seebad.",
    longDescription: "Subotica gilt als Zentrum ungarischer Sezessionsarchitektur mit dem Raichle-Palais (1904) und dem Rathaus mit Zsolnay-Keramik. Der nahe Palić-See war bereits 1880 Austragungsort der Palić-Sportspiele und rundet das Ensemble gemeinsam mit feinen Sandweinen ab.",
    location: "Nord-Vojvodina"
  },
  "36": {
    title: "Naive Malerei von Kovačica",
    shortDescription: "Weltweit geschätzte Volkskunstbewegung der slowakischen Gemeinschaft mit farbenfrohen, poetischen Dorfszenen.",
    longDescription: "Seit den 1940er-Jahren pflegt die slowakische Minderheit in Kovačica eine unverwechselbare Schule der naiven Malerei. Ihre bekannteste Vertreterin Zuzana Halupova wurde von UNICEF gewürdigt; bis heute begeistern die leuchtenden Gemälde Sammler weltweit.",
    location: "Südbanat"
  },
  "37": {
    title: "Restaurant Ambar",
    shortDescription: "Moderne Balkan-Küche im Small-Plate-Format am Save-Ufer — stilvoller Zugang zu regionalen Aromen.",
    longDescription: "In den historischen Backsteinspeichern der Beton Hala interpretiert das preisgekrönte Ambar serbische Klassiker wie Ajvar, Kajmak und Grillspezialitäten als raffinierte „Balkan Tapas“ zum Teilen, begleitet von Boutique-Weinen und über 40 hochwertigen Rakijas.",
    location: "Beton Hala, Belgrad"
  },
  "42": {
    title: "Salon 1905",
    shortDescription: "Grandioses Fine Dining im historischen Geozavod-Gebäude — Belle-Époque-Glanz trifft klassische europäische Kochkunst.",
    longDescription: "Der Salon 1905 residiert im monumentalen Gebäude der Belgrader Genossenschaft (1907–1910) inmitten von Marmor, Bronze und Blattgold. Die Küche verbindet regionale Bio-Zutaten mit klassischer europäischer Präzision zu einem unvergesslichen historischen Genussmoment.",
    location: "Savamala, Belgrad"
  },
  "44": {
    title: "Freilichtmuseum Sirogojno („Staro Selo“)",
    shortDescription: "Authentisches Bergdorf des 19. Jahrhunderts und Heimat der legendären Sirogojno-Stricktradition.",
    longDescription: "Das Freilichtmuseum „Staro Selo“ bewahrt über 40 bis zu 150 Jahre alte Blockhäuser der dinarischen Bergkultur. Zugleich entstand hier in den 1970er-Jahren der weltbekannte Sirogojno-Strickstil, der handgefertigte Wollpullover bis auf Pariser Laufstege brachte.",
    location: "Region Zlatibor"
  },
  "45": {
    title: "Festung Niš",
    shortDescription: "Bedeutende osmanische Festung auf römischen Fundamenten in der Geburtsstadt Kaiser Konstantins des Großen.",
    longDescription: "Die heutige Anlage von 1723 erhebt sich über den Ruinen des antiken Naissus und byzantinischer Bauten. Im Inneren liegen die Bali-Beg-Moschee aus dem 16. Jahrhundert, ein römisches Lapidarium und das alte Hamam; im Sommer bildet sie die Kulisse des Nišville Jazz Festivals.",
    location: "Niš, Südserbien"
  },
  "46": {
    title: "Resava-Höhle",
    shortDescription: "Eine der eindrucksvollsten Schauhöhlen des Balkans mit Millionen Jahre alten Kalzitformationen.",
    longDescription: "Die 1962 entdeckte Resava-Höhle erstreckt sich über 4,5 Kilometer, wovon 800 Meter beleuchtet zugänglich sind. Bei konstanten 7 °C leuchten weiße und rote Kalzitsäulen in über 80 Millionen Jahre alten Hallen — ideal kombinierbar mit dem nahegelegenen Kloster Manasija.",
    location: "Zentral-Ostserbien"
  },
  "47": {
    title: "Comunale Caffè e Cucina",
    shortDescription: "Kosmopolitisches Flair an der Save: mediterrane Küche trifft Industrial Chic in der Beton Hala.",
    longDescription: "Das Comunale in den alten Backsteinhallen der Beton Hala steht für gesellige lange Tafeln und präzise italienisch-adriatische Küche — von lang gereifter Pizza bis zu frischem Fisch — mitten im neu belebten Belgrader Flussviertel.",
    location: "Beton Hala, Belgrad"
  },
  "48": {
    title: "Lazarev-Canyon",
    shortDescription: "Eine der wildesten und tiefsten Schluchten Serbiens — ungezähmte Kalksteinwände und dichte Wälder.",
    longDescription: "Mit 4,5 Kilometern steiler Kalkwände ist der Lazarev-Canyon die tiefste Schlucht Ostserbiens. Über 70 Höhlen, darunter die sagenumwobene Lazareva-Höhle, sowie eine unberührte Flora und Fauna bieten ein unverfälschtes Naturerlebnis fernab des Massentourismus.",
    location: "Nahe Bor"
  },
  "52": {
    title: "Gastronomie von Pirot",
    shortDescription: "Authentische Gebirgsküche Südostserbiens — berühmt für gereiften Kačkavalj, gebügelte Wurst und Lamm.",
    longDescription: "Pirot vereint seine jahrhundertealte Kelim-Webkunst mit herausragendem Berg-Terroir. Die geografisch geschützte „Peglana kobasica“ (gebügelte Wurst), gereifter Kačkavalj-Käse und langsam gegartes Gebirgslamm stehen für höchste handwerkliche Qualität.",
    location: "Südostserbien"
  },
  "54": {
    title: "Dom des Heiligen Sava",
    shortDescription: "Eines der größten orthodoxen Gotteshäuser der Welt und Wahrzeichen Belgrads mit prachtvollen Goldmosaiken.",
    longDescription: "Die gewaltige Kuppel des Doms auf dem Vračar-Plateau ragt 70 Meter in den Himmel. Im Inneren bedecken 15.000 Quadratmeter goldglänzende Mosaike nach Entwürfen von Nikolaj Muchin Wände und Gewölbe, ergänzt durch die kunstvolle Krypta aus Marmor und Gold.",
    location: "Vračar, Belgrad"
  },
  "55": {
    title: "Weinstraßen der Šumadija",
    shortDescription: "Serbiens dynamischste moderne Weinregion mit sanften Hügeln, Boutique-Weingütern und heimischen Rebsorten.",
    longDescription: "Oft als „serbische Toskana“ bezeichnet, knüpft die Šumadija an die königliche Weintradition von Oplenac aus den 1920er-Jahren an. Weingüter wie Aleksandrović und Radovanović kultivieren auf Kalksteinhängen Sauvignon Blanc, Riesling und den autochthonen Prokupac.",
    location: "Zentralserbien"
  },
  "56": {
    title: "Oplenac & Königliches Mausoleum",
    shortDescription: "Das dynastische Herz des modernen Serbien mit einer der aufwendigsten Mosaikkirchen Europas.",
    longDescription: "Die von König Peter I. Karađorđević gestiftete Kirche des Heiligen Georg auf dem Hügel Oplenac beherbergt das königliche Mausoleum. Über 40 Millionen Glasmosaiksteine in 15.000 Farbtönen bilden 725 Kompositionen nach den bedeutendsten mittelalterlichen Fresken Serbiens.",
    location: "Topola, Zentralserbien"
  },
  "57": {
    title: "Bergresort Kopaonik",
    shortDescription: "Serbiens führendes Hochgebirgsresort — Ganzjahresziel für Skisport, Wandern und alpinen Wellness am „Sonnenberg“.",
    longDescription: "Kopaonik überzeugt mit subalpinem Klima und rund 160 Sonnentagen pro Jahr. Einst bedeutendes mittelalterliches Bergbauzentrum, verbindet der Nationalpark heute erstklassige Skihotels, klare Höhenluft und gepflegte regionale Gastronomie.",
    location: "Südserbien"
  },
  "58": {
    title: "Kafanas von Alt-Zemun",
    shortDescription: "Authentische Flussgastronomie im habsburgischen Charme Alt-Zemuns mit Fischsuppe und Tamburica-Musik.",
    longDescription: "Alt-Zemun bewahrt ein eigenständiges mitteleuropäisches Flair entlang der Donau. In den historischen Ufer-Kafanas zu Füßen des Millenniumsturms Gardoš (1896) genießt man frische Donau-Fischsuppe und akustische Altstadtmusik bei Sonnenuntergang.",
    location: "Zemun, Belgrad"
  },
  "62": {
    title: "Feuchtgebiet Carska Bara",
    shortDescription: "Eines der artenreichsten Feuchtgebiete des Balkans — Rückzugsort für über 250 Vogelarten in der Pannonischen Tiefebene.",
    longDescription: "Das Ramsar-Schutzgebiet Carska Bara am Zusammenfluss von Begej und Theiß vereint Schilfgürtel, Auenwälder und Steppenreste. Bei einer ruhigen Bootsfahrt auf dem Alten Begej lassen sich Purpurreiher, Seeadler und die stille Weite der Ebene erleben.",
    location: "Nahe Zrenjanin"
  },
  "63": {
    title: "Boutique-Rakija-Brennereien",
    shortDescription: "Entdeckungsreise durch Serbiens handwerkliche Edelbrandkultur — Familienbrennereien für Pflaume, Quitte und Aprikose.",
    longDescription: "Serbiens Boutique-Brennereien widmen sich terroirgeprägten Obstbränden mit der Sorgfalt schottischer Single-Malt-Destillerien. Alte Sorten wie die Crvena-Ranka-Pflaume reifen in serbischer Eiche zu komplexen, fein ausbalancierten Destillaten.",
    location: "Mehrere Regionen Serbiens"
  },
  "67": {
    title: "Pirot-Kelim-Weberei",
    shortDescription: "UNESCO-geschütztes immaterielles Kulturerbe — handgewebte beidseitige Kelims vom Hochwebstuhl mit geometrischer Symbolik.",
    longDescription: "Die Pirot-Kelim-Weberei pflegt seit Jahrhunderten die Kunst des beidseitigen Flachgewebes aus regionaler Bergwolle mit 95 überlieferten Mustern und 122 Ornamenten. In Werkstätten wie „Damsko srce“ entstehen kostbare Textilien, die einst Königen als Staatsgeschenke überreicht wurden.",
    location: "Pirot, Südostserbien"
  },
  "70": {
    title: "Trompetenfestival Guča",
    shortDescription: "Das weltweit größte Treffen von Blaskapellen — pure balkanische Lebensfreude und mitreißende Blechbläser-Virtuosität.",
    longDescription: "Guča ist die inoffizielle Welthauptstadt der Balkan-Blasmusik, hervorgegangen aus Militärkapellen des 19. Jahrhunderts und veredelt durch virtuose Roma-Orchester. Hunderttausende Besucher erleben hier jeden Sommer ein unvergleichliches akustisches und kulinarisches Spektakel.",
    location: "Guča, Südwestserbien"
  },
  "72": {
    title: "Vojvodina-Salaš (Traditionelle Bauernhöfe)",
    shortDescription: "Gelebte Slow-Food-Kultur in der Pannonischen Ebene — mehrstündige Tafelrunden auf historischen Höfen des 19. Jahrhunderts.",
    longDescription: "Die historischen Salaš-Höfe rund um Novi Sad, etwa der bekannte Salaš 137, bewahren die ruhige ländliche Gastfreundschaft der Vojvodina. Langsam geschmorte Ente, hausgemachter Strudel, regionale Weine und leise Tamburica-Klänge laden zum genussvollen Entschleunigen ein.",
    location: "Region Novi Sad / Vojvodina"
  },
  "75": {
    title: "Waldauszeit im Tara-Gebirge & Wanderung Banjska Stena",
    shortDescription: "Eine der erholsamsten Kurzwanderungen des Balkans — dichte Nadelwälder öffnen sich plötzlich über dem Drina-Canyon.",
    longDescription: "Der Weg zur Banjska Stena ist ein Paradebeispiel für Waldbaden inmitten seltener Pančić-Fichten. Am Ende öffnet sich der 1.000 Meter tiefe Abgrund über der Drina — eine leicht zugängliche Route mit hochalpiner Dramatik und vollkommener Ruhe.",
    location: "Nationalpark Tara"
  },
  "76": {
    title: "Sanftes Drina-Rafting & Flusslodges",
    shortDescription: "Ruhige Flusstour mit Fokus auf smaragdgrüne Schluchtenlandschaften, klares Gebirgswasser und entspanntes Genießen.",
    longDescription: "Beim Soft-Rafting auf der Drina steht ruhiges Gleiten statt Nervenkitzel im Mittelpunkt. Vorbei am weltberühmten „Haus auf dem Felsen“ (1968) genießen Gäste Mittagessen mit frischer Forelle und Rakija auf privaten Holzflößen in einem der reinsten Flüsse Europas.",
    location: "Westserbien / Drina"
  },
  "77": {
    title: "Durmitor-Gebirge & Schwarzer See (Ausflug)",
    shortDescription: "Gletscherseen, genussvolle Wanderungen und schroffe Kalkgipfel in einer UNESCO-geschützten Bergwelt.",
    longDescription: "Der Nationalpark Durmitor im Norden Montenegros ergänzt Reisen durch Westserbien auf ideale Weise. Achtzehn als „Bergaugen“ bekannte Gletscherseen — allen voran der Schwarze See — und die kühne Tara-Brücke von 1940 prägen diese alpine Kulturlandschaft.",
    location: "Nordmontenegro"
  },
  "78": {
    title: "E-Bike-Weinrouten der Fruška Gora",
    shortDescription: "Sanfte Bewegung kombiniert mit Weinkultur und Gastronomie über Waldstraßen und sonnige Weinberge.",
    longDescription: "Die E-Bike-Routen durch die Fruška Gora verbinden 16 historische Klöster mit Boutique-Weingütern rund um Irig, der Heimat des legendären Gewürzweins Bermet. Befestigte Wald- und Weinbergwege machen diese Tour zur stilvollsten Outdoor-Genussroute Nordserbiens.",
    location: "Region Fruška Gora"
  },
  "79": {
    title: "Private Drina-Regatta — Exklusive Flusstour",
    shortDescription: "Kuratierte private Floßfahrt durch smaragdgrüne Schluchten mit Badestopps und schwimmendem Mittagessen.",
    longDescription: "Fernab des Trubels der öffentlichen Regatta gleiten private Holzflöße gemächlich durch den 1.000 Meter tiefen Drina-Canyon. Mit Bordküche, erfrischenden Badepausen im kristallklaren Wasser und tiefgrünen Wäldern bietet diese Tour vollkommene Privatsphäre.",
    location: "Bajina Bašta / Drina"
  },
  "80": {
    title: "Ada Ciganlija — Aktiv am Wasser in Belgrad",
    shortDescription: "Belgrads grüne Bewegungszone mitten in der Stadt: Radfahren, Kajak, Stand-Up-Paddling und Waldwege.",
    longDescription: "Die als „Belgrader Meer“ bekannte Halbinsel Ada Ciganlija an der Save bietet einen sieben Kilometer langen See mit Blauer Flagge, neun Kilometer Strände sowie schattige Lauf- und Radwege — ideal für eine spontane Kajak- oder Sportauszeit.",
    location: "Belgrad"
  },
  "81": {
    title: "Via Ferrata Kablar — Sanftes Vertikalabenteuer",
    shortDescription: "Einsteigerfreundlicher gesicherter Klettersteig mit weitem Panoramablick über die Ovčar-Kablar-Schlucht.",
    longDescription: "Der Klettersteig am Berg Kablar führt gesichert über Kalkfelsen hoch über den Schleifen der Westlichen Morava und den zehn mittelalterlichen Klöstern der „Serbischen Heiligen Berge“. Das kontrollierte Abenteuer lässt sich perfekt mit den nahen Thermalquellen von Ovčar Banja verbinden.",
    location: "Ovčar-Kablar-Schlucht"
  },
  "82": {
    title: "Reiten im Zlatibor-Hochland",
    shortDescription: "Kuratierte Ausritte über sanfte Bergweiden, durch Kiefernwälder und ruhige Dorfpfade.",
    longDescription: "Auf 900 bis 1.100 Metern Höhe pflegt das Zlatibor-Hochland eine lange Reittradition. Geführte Ausritte folgen historischen Dorfwegen abseits des Zentrums und verbinden sanfte Bewegung mit der erholsamen Höhenluft Westserbiens.",
    location: "Region Zlatibor"
  },
  "84": {
    title: "Sonnenuntergangs-Kajak unter der Belgrader Festung",
    shortDescription: "Meditatives Paddeln am Zusammenfluss von Save und Donau mit Blick auf Kalemegdan und beleuchtete Mauern.",
    longDescription: "Vom Wasser aus offenbart sich die 2.000-jährige Geschichte Belgrads aus neuer Perspektive. Unterhalb der Festungsmauern des 18. Jahrhunderts und des beleuchteten Sieger-Denkmals entsteht bei Sonnenuntergang eine ruhige, unvergessliche Großstadt-Auszeit.",
    location: "Zusammenfluss, Belgrad"
  },
  "85": {
    title: "Splavarenje Tarom — Rafting in der Tara-Schlucht",
    shortDescription: "Rafting und Floßfahrten in Europas tiefster Schlucht — Stille, Urwälder und türkisfarbenes Wasser.",
    longDescription: "Eine Fahrt durch die bis zu 1.333 Meter tiefe, UNESCO-geschützte Tara-Schlucht knüpft an die historische Tradition der Holzflößer an. Kristallklares türkises Wasser, hochaufragende Kalkwände und urwüchsige Kiefernwälder schenken vollkommenen Abstand vom Alltag.",
    location: "Region Tara-Schlucht"
  },
  "101": {
    title: "Nišville Jazz Festival",
    shortDescription: "Erstklassiger Live-Jazz trifft auf südserbische Küche und erlesene Weine innerhalb einer osmanischen Festung.",
    longDescription: "Das Nišville Jazz Festival verbindet internationale Jazz-Größen mit der aromatischen Gastronomie und Weinkultur Südserbiens. Zwischen den historischen Steinmauern der Festung Niš genießen Kulturliebhaber laue Sommerabende mit exzellenter Musik und regionalen Jahrgängen.",
    location: "Festung Niš"
  }
};
