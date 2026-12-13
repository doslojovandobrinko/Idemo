/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Hungary — Native Hungarian (Magyar / HU) Translations for all 30
 * Canonical Hungary Recommendations (hu-budapest-01..05, hu-balaton-01..05,
 * hu-tokaj-01..05, hu-eger-01..05, hu-pecs-01..05, hu-gyor-01..05).
 *
 * Used automatically when `language === 'hu'` if the Supabase record does not
 * yet carry an editor-overridden `translations.hu` payload.
 */

export interface HungaryRecommendationHuFields {
  title: string;
  shortDescription: string;
  longDescription: string;
  location: string;
  bestTimeToVisit: string;
  insiderTip: string;
}

export const HUNGARY_RECOMMENDATIONS_HU: Record<string, HungaryRecommendationHuFields> = {
  'hu-budapest-01': {
    title: 'Budai Várnegyed és Halászbástya',
    shortDescription:
      'Neoromán mészkő teraszok, a Mátyás-templom Zsolnay-kerámia tetőzete és középkori macskaköves utcák magasan a Duna fölött.',
    longDescription:
      'A Duna fölé emelkedő Budai Várhegyen találkozik Magyarország királyi múltja a főváros legszebb panorámájával. A Halászbástya tornyai alól páratlan kilátás nyílik az Országházra és a pesti Duna-partra, míg a környező csendes utcákban évszázados polgárházak és hangulatos cukrászdák várják a sétálókat.',
    location: 'Budai Várnegyed, Budapest',
    bestTimeToVisit: 'Napkeltekor a csendes teraszokért vagy alkonyatkor a kivilágított Dunáért',
    insiderTip: 'A Halászbástya alsó teraszai reggel 9 előtt és este 7 után szabadon látogathatók, és pont ugyanazt a lélegzetelállító panorámát kínálják.',
  },
  'hu-budapest-02': {
    title: 'Széchenyi és Rudas történelmi gyógyfürdők',
    shortDescription:
      'Gőzölgő ásványi medencék a Városliget neobarokk sárga udvaraitól a 16. századi török nyolcszögletű kupoláig.',
    longDescription:
      'Budapest több mint száz természetes hőforrásra épült, így a fürdőkultúra a város mindennapi szertartása. A Széchenyi Gyógyfürdő szabadtéri gőzölgő medencéi és a Rudas Fürdő 1550-es évekbeli török kupolája valamint dunai panorámás tetőmedencéje két teljesen eltérő, mégis ikonikus magyar fürdőélményt nyújt.',
    location: 'Városliget és Gellért rakpart, Budapest',
    bestTimeToVisit: 'Hétköznap reggel 8 órakor vagy friss őszi-téli estéken',
    insiderTip: 'Vigyen saját papucsot és törölközőt – a medencék körül kötelező a papucs, a Rudas tetőmedencéjét pedig naplemente körül érdemes kipróbálni.',
  },
  'hu-budapest-03': {
    title: 'Magyar Országház és esti Duna-korzó',
    shortDescription:
      'Steindl Imre neogótikus remekműve és aranyórás séta a kivilágított pesti Duna-part mentén.',
    longDescription:
      'A pesti rakpart ékköve, az Országház impozáns kupolája őrzi a magyar Szent Koronát. A vezetett parlamenti séta után a Duna-korzó és a Lánchíd esti fényei, vagy a 2-es villamos panorámaútvonala Budapest legemlékezetesebb építészeti élményét adják.',
    location: 'Kossuth Lajos tér és Duna-korzó, Budapest',
    bestTimeToVisit: 'Késő délutáni tárlatvezetés, majd séta naplemente után',
    insiderTip: 'Az Országház belső túráira napokkal előre érdemes online jegyet foglalni, személyi igazolvánnyal vagy útlevéllel érkezve.',
  },
  'hu-budapest-04': {
    title: 'Nagy Vásárcsarnok és klasszikus pesti kávéházak',
    shortDescription:
      '1897-es vasszerkezetű piac szegedi fűszerpaprikával és mangalicával, márványasztalos irodalmi kávéházakkal párosítva.',
    longDescription:
      'A Fővám téri Nagy Vásárcsarnok Zsolnay-cserepes tetőzete alatt generációk óta sorakoznak a termelői standok, ahol fűszerpaprika, házi savanyúság és tokaji bor kapható. A közeli történelmi kávéházak – mint a Centrál vagy a Gerbeaud – tökéletesen őrzik a boldog békeidők budapesti kávéházi hangulatát.',
    location: 'Fővám tér és Belváros, Budapest',
    bestTimeToVisit: 'Hétköznap 8:30 és 10:30 között, még a déli tömeg előtt',
    insiderTip: 'A csarnok alagsorában találja a legjobb házi savanyúságokat, a klasszikus pesti kávéházakban pedig kérjen Dobos- vagy Eszterházy-tortát.',
  },
  'hu-budapest-05': {
    title: 'Szentendre művészvárosa és a visegrádi Dunakanyar',
    shortDescription:
      'Pasztell barokk sikátorok, Duna-parti galériák és dombtetőn őrködő királyi fellegvár a Dunakanyar felett.',
    longDescription:
      'Budapesttől északra a Duna festői kanyart ír le a Visegrádi-hegység ölelésében. Szentendre macskaköves utcái, galériái és Duna-parti sétánya után Visegrád középkori Fellegvára nyújt lenyűgöző kilátást a folyóra és a környező erdőkre.',
    location: 'Szentendre és Visegrád, Dunakanyar',
    bestTimeToVisit: 'Tavasztól őszig hétköznap reggel indulva',
    insiderTip: 'Áprilistól októberig a MAHART menetrend szerinti dunai hajója Szentendrére és Visegrádra varázslatos vízi megérkezést kínál.',
  },
  'hu-balaton-01': {
    title: 'Tihanyi Bencés Apátság és a levendulás félsziget',
    shortDescription:
      '11. századi kéttornyú apátság a Balatonba nyúló vulkáni félszigeten, illatos levendulamezőkkel körülölelve.',
    longDescription:
      'Az 1055-ben alapított Tihanyi Bencés Apátság kriptájában nyugszik I. András király, alapítólevele pedig a legrégebbi magyar nyelvű szavakat őrzi. A félsziget pereméről mindkét balatoni medence belátható, nyár elején pedig lila virágba borulnak a történelmi levendulások.',
    location: 'Tihanyi-félsziget, Balaton',
    bestTimeToVisit: 'Június közepén a levendulavirágzáskor vagy kora őszi napsütésben',
    insiderTip: 'Sétáljon le a Belső-tó mentén az Ófalu nádtetős házaihoz, és kóstoljon levendulás szörpöt vagy házi rétest a Pisky sétányon.',
  },
  'hu-balaton-02': {
    title: 'Badacsonyi bazaltorgonák és vulkáni borteraszok',
    shortDescription:
      'A Balaton északi partja fölé magasodó tanúhegyek, ahol ásványos Olaszrizling és ritka Kéknyelű terem.',
    longDescription:
      'Az egykori vulkáni kürtők maradványaként emelkedő Badacsony bazaltos talaja és a tó vízfelületéről visszaverődő napfény karakteres fehérborokat ad. A dűlők között kanyargó Római út mentén családi pincészetek és panorámás borteraszok sorakoznak.',
    location: 'Badacsony, Balaton északi part',
    bestTimeToVisit: 'Szeptemberi szüret idején vagy derűs május–októberi délutánokon',
    insiderTip: 'Kóstolja meg a kizárólag itt őshonos Kéknyelű fajtát egy panorámás teraszon, és sétáljon fel a Kisfaludy-kilátóhoz naplemente előtt.',
  },
  'hu-balaton-03': {
    title: 'Hévízi Gyógytó – természetes tündérrózsás termáltó',
    shortDescription:
      'Európa legnagyobb biológiailag aktív természetes termáltava, ahol télen-nyáron nyílnak a tündérrózsák a 24–38 °C-os vízben.',
    longDescription:
      'A Hévízi-tó mélyén fakadó geotermikus forrás néhány naponta teljesen kicseréli a tó ásványi anyagokban gazdag vizét. Télen párafelhő borítja a felszínt, nyáron pedig vörös és fehér indiai tündérrózsák között lebeghetnek a fürdőzők a csendes őspark ölelésében.',
    location: 'Hévíz, Balaton nyugati térség',
    bestTimeToVisit: 'Egész évben – ősszel és télen a gőzölgő víz különösen varázslatos',
    insiderTip: 'Béreljen egy egyszerű habszivacs úszógumit a bejáratnál, hogy könnyedén, pihenve lebeghessen a mély gyógyvízben.',
  },
  'hu-balaton-04': {
    title: 'Balaton-felvidék és a Káli-medence kőfalvai',
    shortDescription:
      'Védett pannon völgy meszelt kőházakkal, vulkáni kőtengerekkel és vasárnapi termelői piacokkal.',
    longDescription:
      'A Balatontól pár kilométerre északra húzódó Káli-medencét gyakran nevezik a magyar Toszkánának. Köveskál, Mindszentkálla és Szentbékkálla csendes utcái, a kőtenger sziklái és a káptalantóti Liliomkert piac a vidéki Magyarország legkifinomultabb arcát mutatják.',
    location: 'Káli-medence, Balaton-felvidék',
    bestTimeToVisit: 'Vasárnap délelőtt a káptalantóti piac miatt, tavasztól kora őszig',
    insiderTip: 'Érkezzen 9 óra körül a Liliomkert piacra friss kovászos kenyérért, kecskesajtért és helyi mangalicasonkáért, majd ebédeljen Köveskálon.',
  },
  'hu-balaton-05': {
    title: 'Keszthelyi Festetics-kastély és Helikon Könyvtár',
    shortDescription:
      'Barokk főúri rezidencia Magyarország egyetlen épen megmaradt, több mint 80 000 kötetes főúri könyvtárával.',
    longDescription:
      'A Festetics család keszthelyi kastélya elegáns parkjával, hintómúzeumával és faragott tölgyfa Helikon Könyvtárával a magyar arisztokrácia aranykorát idézi. A könyvtárterem ritka ősnyomtatványai és glóbuszai ma is eredeti helyükön láthatók.',
    location: 'Keszthely, Balaton',
    bestTimeToVisit: 'Délelőtt vagy kora délután, a nyári kastélyparki koncertek idején is remek',
    insiderTip: 'A kombinált jeggyel a történelmi hintókiállítás és a pálmaház is bejárható – szánjon legalább két nyugodt órát a látogatásra.',
  },
  'hu-tokaj-01': {
    title: 'Tokaji történelmi vulkáni pincék és aszúkóstoló',
    shortDescription:
      'Évszázados riolittufa pincelabirintusok nemes pincepenésszel, száraz Furminttal és aranyszínű Tokaji Aszúval.',
    longDescription:
      'A világ első zárt borvidéke (1737) a Bodrog és a Tisza találkozásánál születő őszi ködöknek köszönheti a nemesrothadást. A sötét vulkáni tufába vájt pincékben gönci hordókban érlelődik a száraz Furmint, a Szamorodni és a világhírű 5–6 puttonyos Tokaji Aszú.',
    location: 'Tokaj, Tokaj-Hegyalja',
    bestTimeToVisit: 'Ősszel a szüret idején, de a hűvös pincék egész évben látogathatók',
    insiderTip: 'Foglaljon előre vezetett kóstolót egy családi pincészetnél, és a híres aszú mellett mindenképp kóstoljon dűlőszelektált száraz Furmintot is.',
  },
  'hu-tokaj-02': {
    title: 'Bodrogzug ártéri vízivilág és Kopasz-hegyi kilátás',
    shortDescription:
      'Tükörsima holtágak és galériaerdők a Bodrog és a Tisza összefolyásánál, a vulkáni Kopasz-hegy lábánál.',
    longDescription:
      'A Tokaji-hegy lábánál elterülő Bodrogzug védett vizes élőhelye kenuval vagy csendes elektromos csónakkal fedezhető fel legjobban. A nádasok és fűzfák között kócsagok, jégmadarak és hódok élnek, miközben a háttérben a híres szőlőhegy sziluettje emelkedik.',
    location: 'Tokaj és Bodrogzug, Zemplén',
    bestTimeToVisit: 'Májustól szeptemberig kora reggel vagy naplemente előtt',
    insiderTip: 'Béreljen kenut a tokaji vízitúra-kikötőben kora reggel, amikor a folyó tükörsima és a madárvilág a legaktívabb.',
  },
  'hu-tokaj-03': {
    title: 'Sárospataki Rákóczi-vár és Református Kollégium Könyvtára',
    shortDescription:
      'Késő reneszánsz vízivár a Bodrog partján és Közép-Európa egyik leglenyűgözőbb klasszicista nagykönyvtára.',
    longDescription:
      'A Bodrog partján álló Vörös-torony és a Rákóczi-vár a magyar szabadságharcok történelmi jelképe. Néhány perc sétára található az 1531-ben alapított Sárospataki Református Kollégium, amelynek lenyűgöző Nagykönyvtára ritka kódexeket és ősnyomtatványokat őriz.',
    location: 'Sárospatak, Tokaj és Zemplén',
    bestTimeToVisit: 'Egész évben; a várkert tavasszal és kora ősszel a legszebb',
    insiderTip: 'Ellenőrizze előre a Kollégium Nagykönyvtárának nyitvatartását, mivel sok hétfőn zárva tart – a belső galéria kihagyhatatlan.',
  },
  'hu-tokaj-04': {
    title: 'Hercegkúti UNESCO pincesorok (Kőporosi és Gombos-hegyi)',
    shortDescription:
      'Négy emeletben sorakozó, háromszögletű kőpincék zöld domboldalakba ágyazva – Európa egyik legfotogénebb borfaluja.',
    longDescription:
      'A Sárospatak melletti sváb gyökerű Hercegkút domboldalait közel százötven szimmetrikus, kőből rakott pincetorok díszíti. A UNESCO világörökség részét képező Gombos-hegyi és Kőporosi pincesorokon a helyi borászok szívesen fogadják az előre bejelentkező vendégeket.',
    location: 'Hercegkút, Tokaj-Hegyalja',
    bestTimeToVisit: 'Késő délutáni aranyszínű fényekben, áprilistól novemberig',
    insiderTip: 'Sétáljon fel a Gombos-hegyi pincesor feletti kálvária-dombra a klasszikus, képeslapszerű kilátásért a zöld pinceháztetőkre.',
  },
  'hu-tokaj-05': {
    title: 'Mád történelmi borfalu és a 1795-ös zsinagóga',
    shortDescription:
      'Grand cru vulkáni dűlők ölelésében fekvő barokk borfalu és Magyarország egyik legszebben felújított késő barokk zsinagógája.',
    longDescription:
      'Mád a Tokaji borvidék egyik legelismertebb szárazboros központja, amelyet olyan híres dűlők öveznek, mint a Szent Tamás és a Betsek. A falu szívében álló, 1795-ben épült copf stílusú zsinagóga és rabbiház a régió egykori borkereskedő zsidó közösségének örökségét őrzi.',
    location: 'Mád, Tokaj-Hegyalja',
    bestTimeToVisit: 'Csütörtöktől vasárnapig, amikor a borbisztrók és a zsinagóga is nyitva tart',
    insiderTip: 'Párosítsa a zsinagóga látogatását egy előre egyeztetett mádi dűlőtúrával és kóstolóval egy családi birtokon.',
  },
  'hu-eger-01': {
    title: 'Egri Vár, barokk belváros és az oszmán minaret',
    shortDescription:
      'Történelmi fellegvár pasztell barokk terek, a Líceum Könyvtár és Európa legészakibb török minaretje fölött.',
    longDescription:
      'Az 1552-es ostromról híres Egri Vár falairól páratlan kilátás nyílik a város barokk templomtornyaira. A Dobó tér, az Egri Bazilika, a Líceum freskókkal díszített Főegyházmegyei Könyvtára és a 40 méteres török minaret egyetlen kényelmes gyalogos körsétával bejárható.',
    location: 'Eger belváros',
    bestTimeToVisit: 'Tavasszal és ősszel délelőtt, a belváros nyugodt sétájához',
    insiderTip: 'A Líceum legfelső szintjén található 18. századi Camera Obscura tiszta időben élőben vetíti ki Eger utcáit egy fehér asztalra.',
  },
  'hu-eger-02': {
    title: 'Szépasszony-völgyi történelmi pincesor',
    shortDescription:
      'Patkó alakú völgy közel kétszáz riolittufába vájt borospincével, bársonyos Egri Bikavérrel és friss Egri Csillaggal.',
    longDescription:
      'Eger belvárosától rövid sétára nyílik a Szépasszony-völgy, ahol több száz éve érlelik a borokat a puha vulkáni kőzetbe faragott pincékben. A kézműves családi pincészeteknél egyszerre ismerheti meg az elegáns Egri Csillag fehér házasítást és a testes Egri Bikavért.',
    location: 'Szépasszony-völgy, Eger',
    bestTimeToVisit: 'Késő délutántól estig, különösen ősszel',
    insiderTip: 'Keresse a völgy elismert családi pincészeteit, amelyek palackozott Superior és Grand Superior tételeket is kínálnak pohárra.',
  },
  'hu-eger-03': {
    title: 'Lillafüredi Palotaszálló, Hámori-tó és a Bükk ösvényei',
    shortDescription:
      'Függőkertek, meseszerű neoreneszánsz kastélyszálló a smaragdzöld Hámori-tó felett és erdei kisvasút.',
    longDescription:
      'A Bükk sűrű bükkerdői között megbújó Lillafüred a romantikus magyar hegyvidék jelképe. A Palotaszálló teraszos függőkertjei, a Szinva-vízesés, az Anna-mésztufabarlang és a Hámori-tavon való csónakázás tökéletes egynapos természeti feltöltődést kínál.',
    location: 'Lillafüred és Bükk-hegység',
    bestTimeToVisit: 'Októberi őszi lombszíneződéskor vagy hűs nyári napokon',
    insiderTip: 'Utazzon egy szakaszt a Lillafüredi Állami Erdei Vasúttal Garadna felé, majd ebédeljen friss bükki pisztrángot a pisztrángtelepen.',
  },
  'hu-eger-04': {
    title: 'Hortobágyi puszta és a Kilenclyukú híd',
    shortDescription:
      'Európa legnagyobb összefüggő természetes füves pusztája – UNESCO világörökség racka juhokkal, szürkemarhákkal és csikósokkal.',
    longDescription:
      'A Hortobágyi Nemzeti Park végtelen horizontja, gémeskútjai és a 19. századi Kilenclyukú kőhíd a magyar pásztorhagyomány élő emlékműve. A pusztai szafarin őshonos magyar szürkemarhák, csavart szarvú rackák és a csikósok lovas bemutatói kelnek életre.',
    location: 'Hortobágyi Nemzeti Park',
    bestTimeToVisit: 'Tavasszal és ősszel – októberben több tízezer daru vonulása figyelhető meg',
    insiderTip: 'Ősszel foglaljon naplementés darules-túrát a nemzeti park szakvezetőivel, és kóstoljon bográcsos gulyást a Hortobágyi Csárdában.',
  },
  'hu-eger-05': {
    title: 'Hollókő – UNESCO palóc ófalu',
    shortDescription:
      'Élő világörökségi dombvidéki falu 67 fehérre meszelt, fa tornácos parasztházzal egy 13. századi kővár alatt.',
    longDescription:
      'A Cserhát lankái között megbújó Hollókő nem skanzen, hanem ma is lakott, 17–18. századi hangulatát őrző palóc falu. A fehérre meszelt tornácos házakban kézműves műhelyek, szövőház és helyi sajtkészítők várják a látogatókat a középkori várrom árnyékában.',
    location: 'Hollókő, Nógrád megye',
    bestTimeToVisit: 'Hétköznap vagy kora hétvégi délelőttön tavasztól őszig',
    insiderTip: 'Sétáljon fel a falu fölötti középkori Hollókői Várba a Cserhát panorámájáért, majd kóstoljon házi palóc levest az ófaluban.',
  },
  'hu-pecs-01': {
    title: 'Pécsi Ókeresztény Sírkamrák és a Dzsámi',
    shortDescription:
      '4. századi római festett sírkamrák egy mediterrán hangulatú főtér alatt, rézkupolás török dzsámival koronázva.',
    longDescription:
      'Pécs kétezer éves történelme egyetlen séta alatt tárul fel: az UNESCO világörökség részét képező római kori Sopianae festett sírkamrái fölött áll a négy tornyú székesegyház és a Széchenyi teret uraló Gázi Kászim pasa dzsámija, amely ma keresztény templomként működik.',
    location: 'Széchenyi tér és Dóm tér, Pécs',
    bestTimeToVisit: 'Egész évben; a déli mediterrán mikroklíma tavasszal és ősszel különösen kellemes',
    insiderTip: 'A Cella Septichora Látogatóközpont üvegpadlóján sétálva felülről és belülről is megcsodálhatja az 1600 éves ókeresztény freskókat.',
  },
  'hu-pecs-02': {
    title: 'Zsolnay Kulturális Negyed és az eozin porcelán öröksége',
    shortDescription:
      'Megújult 19. századi kerámiagyári negyed smaragd-arany színjátszó Zsolnay eozin remekművekkel és kézműves műhelyekkel.',
    longDescription:
      'A Zsolnay család egykori gyártelepe ma Pécs vibráló művészeti központja, ahol a titkos eozinmáz-technológiával készült szecessziós kerámiák, a Gyugyi-gyűjtemény és a családi mauzóleum mellett galériák, kávézók és kézműves boltok működnek.',
    location: 'Zsolnay Kulturális Negyed, Pécs',
    bestTimeToVisit: 'Keddtől vasárnapig 10:00–17:00 között (a kiállítások hétfőn zárva)',
    insiderTip: 'Ne hagyja ki a dombtetőn álló Zsolnay Mauzóleumot – az eozin oroszlánok őrizte sírkápolna a negyed legszebb rejtett ékköve.',
  },
  'hu-pecs-03': {
    title: 'Villányi történelmi pincesor és siklósi pincék',
    shortDescription:
      'Magyarország legnaposabb vörösborvidéke sváb pincesorral, bársonyos Cabernet Franc és Kékfrankos borokkal.',
    longDescription:
      'A Villányi-hegység déli, mediterrán lejtőin születnek Magyarország legteltebb vörösborai, élükön a védett eredetű Villányi Franc-nal. A műemléki pincesor macskaköves utcáján generációs borászatok és fine dining borbirtokok sorakoznak egymás mellett.',
    location: 'Villány és Villánykövesd, Baranya',
    bestTimeToVisit: 'Szeptember–november között vagy napsütéses tavaszi hétvégéken',
    insiderTip: 'Álljon meg a közeli Villánykövesd háromszintes, mesebeli színes pincesoránál is egy fotóra és egy nyugodt kóstolóra.',
  },
  'hu-pecs-04': {
    title: 'Mecsek erdei gerince és az Orfűi-tavak',
    shortDescription:
      'Gesztenyés és bükkös mészkőhegyek közvetlenül Pécs felett, kristálytiszta karszttavakkal és működő vízimalommal.',
    longDescription:
      'Pécstől északra percek alatt a Mecsek hűs erdőibe érünk, ahonnan panorámás ösvények vezetnek az Orfűi-tavak völgyébe. Nyáron kajakozás és strandolás, egész évben pedig az Orfűi Malmok működő vízimalma és házi kovászos péksége teszi különlegessé a kirándulást.',
    location: 'Mecsek és Orfű, Baranya',
    bestTimeToVisit: 'Májustól októberig; tavasszal a medvehagyma-erdők illata felejthetetlen',
    insiderTip: 'Kóstoljon frissen sült kenyeret az Orfűi Malmok udvarán, ahol a gabonát ma is a történelmi vízimalom őrli.',
  },
  'hu-pecs-05': {
    title: 'Harkányi kénes gyógyfürdő és a Siklósi Vár',
    shortDescription:
      'Kétszáz éves ásványi kénes gyógypark Magyarország egyik legépebben megmaradt középkori dombtetői várával.',
    longDescription:
      'A harkányi gyógyvíz egyedülálló karbonil-szulfid tartalma miatt kétszáz éve híres regeneráló hatásáról. Mindössze tíz perc autóútra emelkedik a Siklósi Vár, amelynek gótikus erkélyei, várkápolnája és bormúzeuma a középkori Dél-Dunántúlt idézi.',
    location: 'Harkány és Siklós, Baranya',
    bestTimeToVisit: 'Egész évben – ősszel és télen a termálmedencék különösen pihentetők',
    insiderTip: 'Délelőtt fedezze fel a Siklósi Várat és a helyi olaszrizlingeket, majd délután pihenjen a harkányi gyógypark meleg medencéiben.',
  },
  'hu-gyor-01': {
    title: 'Pannonhalmi Főapátság, ezeréves könyvtár és arborétum',
    shortDescription:
      '996 óta élő bencés kolostor a UNESCO világörökség listáján, 400 000 ősi kötettel és időtlen csenddel.',
    longDescription:
      'Szent Márton hegyén több mint ezer éve élnek és dolgoznak bencés szerzetesek. A klasszicista Főkönyvtár 400 000 kötete, a korai gótikus bazilika, a kerengő és a panorámás arborétum a közép-európai szellemi örökség egyik legnemesebb szentélye.',
    location: 'Pannonhalma, Győr-Moson-Sopron',
    bestTimeToVisit: 'Egész évben; hétköznap délelőtt a legbékésebb a hangulat',
    insiderTip: 'A főapátsági séta után térjen be a domboldalban fekvő Viator étterembe vagy a bencés gyógynövénykertbe.',
  },
  'hu-gyor-02': {
    title: 'Győr barokk belvárosa és a Káptalandomb',
    shortDescription:
      'A „folyók városa”, ahol három folyó találkozik pasztell barokk sarokerkélyes polgárházak és a székesegyház kincstára alatt.',
    longDescription:
      'A Mosoni-Duna, a Rába és a Rábca találkozásánál fekvő Győr történelmi belvárosa sétálva fedezhető fel a legjobban. A Káptalandombon álló székesegyházban őrzik Szent László király aranyozott hermáját, a Széchenyi tér barokk homlokzatai pedig nyáron kávézókkal telnek meg.',
    location: 'Belváros és Káptalandomb, Győr',
    bestTimeToVisit: 'Tavasztól őszig késő délután, a folyóparti sétához',
    insiderTip: 'Sétáljon ki a Radó-szigetre naplementekor, és fedezze fel a barokk utcák híres zárt sarokerkélyeit.',
  },
  'hu-gyor-03': {
    title: 'Pannonhalmi Apátsági Pincészet és Levendula-lepárló',
    shortDescription:
      'Modern gravitációs apátsági borászat, lila domboldali levendulamezők és kézműves bencés gyógynövény-készítmények.',
    longDescription:
      'A bencés szerzetesek ezeréves borkészítési és gyógynövényes hagyományát ötvözi a Pannonhalmi Főapátság modern pincészete és gyógynövénykertje. Nyáron a levendulás és a lepárló illata tölti be a domboldalt, a pincében pedig elegáns Rajnai Rizling és Pinot Noir kóstolható.',
    location: 'Pannonhalma',
    bestTimeToVisit: 'Június–július a levendulavirágzás miatt, borkóstolóra egész évben',
    insiderTip: 'A bencés gyógynövénykert boltjában valódi apátsági levendulaolaj, gyógyteák és kézműves csokoládé is kapható.',
  },
  'hu-gyor-04': {
    title: 'Soproni Tűztorony és Kékfrankos borozók',
    shortDescription:
      'Autómentes patkó alakú óváros római falakon, barokk Tűztoronnyal és hangulatos boltozatos poncichter borozókkal.',
    longDescription:
      'Sopron középkori belvárosa Magyarország egyik legépebben megőrzött történelmi városközpontja. A híres Tűztorony körerkélyéről az Alpokalja lankáiig ellátni, a környező utcákban pedig a hagyományos poncichter borozókban ásványos soproni Kékfrankost töltenek.',
    location: 'Belváros, Sopron',
    bestTimeToVisit: 'Egész évben; ősszel a szüret idején különösen hangulatos',
    insiderTip: 'Keressen egy hagyományos fenyőágas vagy szőlőkoszorús „buschenschank” borozót a belvárosban helyi Kékfrankoshoz és házi pogácsához.',
  },
  'hu-gyor-05': {
    title: 'Fertődi Esterházy-kastély és a Fertő-tó nádasai',
    shortDescription:
      'Rokokó dísztermek, ahol Joseph Haydn három évtizeden át alkotott, UNESCO sztyepptavi nádasokkal és kerékpárutakkal.',
    longDescription:
      'A „magyar Versailles”-ként ismert fertődi Esterházy-kastély 126 dísztermével és szimmetrikus franciakertjével a barokk-rokokó pompa csúcsa – itt komponált harminc éven át Joseph Haydn. A közeli Fertő-tó nádasaiban vezetett kerékpár- és madármegfigyelő utak kanyarognak.',
    location: 'Fertőd és Fertő-tó',
    bestTimeToVisit: 'Májustól szeptemberig a nyíló rózsakert és a Haydn-koncertek idején',
    insiderTip: 'Nyáron figyelje a kastély Haydn-teremében rendezett kamarazenei koncerteket, és tegyen egy rövid bringakört a Fertő-tó partján.',
  },
};
