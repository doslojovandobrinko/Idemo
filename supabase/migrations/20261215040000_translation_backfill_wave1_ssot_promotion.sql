-- =============================================================================
-- IDEMO — TRANSLATION BACKFILL WAVE 1: EXISTING APPROVED TRANSLATIONS -> SSOT
-- Migration: 20261215040000_translation_backfill_wave1_ssot_promotion.sql
--
-- STATUS: PREPARED FOR CREATOR APPROVAL (GATE 2 / GATE 3 REPOSITORY ARTIFACT)
--         DO NOT EXECUTE WITHOUT EXPLICIT GATE 5 DEPLOYMENT AUTHORISATION.
--
-- Governance Compliance:
--   - Governance Framework v1.0 (APPROVED, 23 July 2026)
--   - Principle 26 (Core Engine Architecture Freeze — data promotion only)
--   - Principle 30 (Everything Is Draft Until Published — EC-006..EC-008 remain FALSE)
--   - Principle 36 (Supabase Single Source of Truth)
--   - Principle 40 (Human-Only Media Change Authority — zero media mutations)
--
-- Scope (Wave 1 Only):
--   1. Hungary (HU) — 30 published recommendations: translations->'hu'
--      (6 fields/row: title, shortDescription, longDescription, location,
--       bestTimeToVisit, insiderTip = 180 fields total).
--      Source: src/data/hungaryRecommendationsHu.ts
--   2. Serbia (RS) — 16 pilot stop recommendations (EC-006..EC-008 stops):
--      - 'hu': all 16 stops (64 fields)
--      - 'de', 'es', 'ru': 7 missing stops (116, 132, G-01..G-04, G-07; 84 fields)
--      - 'zh': 5 missing stops ONLY (G-01..G-04, G-07; 20 fields)
--      - Explicitly EXCLUDES 'sr' and 'zh' for stops 116 & 132 so that ZERO
--        of the 13 Serbian and 13 Chinese suspected English placeholders are
--        modified during Wave 1 (deferred to Wave 4).
--      Source: src/data/translations/serbia/pilotStopTranslations.ts
--   3. Editorial Collections (RS, is_published = FALSE) — EC-006, EC-007, EC-008:
--      - 'visitorTakeaway': hu, de, es, ru, zh (15 fields; en & sr preserved untouched)
--      - 'journeyRationale': sr, hu, de, es, ru, zh across all 16 stops (96 fields;
--        en preserved untouched)
--      Source: src/lib/editorialCollectionPilot.ts
--
-- Mandatory Safeguards:
--   - Atomic transaction (BEGIN ... COMMIT) serialized with pg_advisory_xact_lock.
--   - Explicit country isolation: requires explicit UPPER(BTRIM(country_code)) = 'HU'
--     or 'RS'; NEVER classifies NULL/blank country_code rows as Serbian.
--   - Strict JSONB type safety: populates ONLY missing keys, JSON null, or blank
--     whitespace strings; ABORTS immediately on any unexpected populated non-string
--     value or unexpected non-object container (translations / locale / journeyRationale).
--   - Exact Rollback Provenance: records every field actually modified by Wave 1 in a
--     private, RLS-locked, service_role-only backup table matching the approved
--     rpe_canonical_migration_backup_20261215 convention
--     (public.translation_backfill_wave1_backup_20261215). Pre-existing identical
--     translations produce ZERO provenance rows and are NEVER touched on rollback.
--     Originally blank ("", "   ") and JSON null fields are restored to their exact
--     original form on rollback.
--   - Preserves ALL unrelated JSONB keys, locales, columns, imagery, publication
--     states, approval states, and commercial/partner relationships.
--   - Idempotent: re-running executes 0 UPDATEs and 0 backup INSERTs when already promoted.
--   - Companion Read-Only Pre-Check:
--       supabase/tests/20261215040000_translation_backfill_wave1_precheck.sql
--   - Paired Rollback:
--       supabase/migrations/rollbacks/20261215040000_translation_backfill_wave1_ssot_promotion_rollback.sql
--   - Companion Read-Only Post-Verification:
--       supabase/tests/20261215040000_translation_backfill_wave1_verify.sql
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 0. Private Service-Role-Only Provenance Backup Table
--    Follows approved IDEMO pattern (rpe_canonical_migration_backup_20261215).
--    Stores ONLY exact pre-migration provenance for fields actually modified by
--    Wave 1 so rollback never relies on string equality alone.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.translation_backfill_wave1_backup_20261215 (
  target_table TEXT NOT NULL CHECK (target_table IN ('recommendations', 'editorial_collections')),
  target_row_id TEXT NOT NULL,
  canonical_identifier TEXT NOT NULL,
  country_code VARCHAR(2) NOT NULL CHECK (country_code IN ('HU', 'RS')),
  locale TEXT NOT NULL CHECK (locale IN ('sr', 'hu', 'de', 'es', 'ru', 'zh')),
  field_path TEXT NOT NULL CHECK (BTRIM(field_path) <> ''),
  row_translations_was_null BOOLEAN NOT NULL DEFAULT FALSE,
  locale_existed_before BOOLEAN NOT NULL,
  container_existed_before BOOLEAN NOT NULL,
  field_existed_before BOOLEAN NOT NULL,
  previous_value JSONB,
  promoted_value TEXT NOT NULL CHECK (BTRIM(promoted_value) <> ''),
  migrated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (target_table, target_row_id, locale, field_path),
  CONSTRAINT chk_wave1_backup_prev_value_consistency CHECK (
    (field_existed_before = FALSE AND previous_value IS NULL)
    OR (field_existed_before = TRUE AND previous_value IS NOT NULL)
  )
);

ALTER TABLE public.translation_backfill_wave1_backup_20261215 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.translation_backfill_wave1_backup_20261215 FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.translation_backfill_wave1_backup_20261215 TO service_role;

COMMENT ON TABLE public.translation_backfill_wave1_backup_20261215 IS
  'Private service_role-only rollback provenance snapshot for Wave 1 migration 20261215040000. Records only fields actually modified by Wave 1 and their exact prior state (missing, JSON null, or blank string). Dropped automatically on clean rollback when zero post-migration edits remain.';

DO $wave1_forward$
DECLARE
  v_hu_payload CONSTANT JSONB := $hu_wave1_payload$
{
  "hu-budapest-01": {
    "hu": {
      "title": "Budai Várnegyed és Halászbástya",
      "shortDescription": "Neoromán mészkő teraszok, a Mátyás-templom Zsolnay-kerámia tetőzete és középkori macskaköves utcák magasan a Duna fölött.",
      "longDescription": "A Duna fölé emelkedő Budai Várhegyen találkozik Magyarország királyi múltja a főváros legszebb panorámájával. A Halászbástya tornyai alól páratlan kilátás nyílik az Országházra és a pesti Duna-partra, míg a környező csendes utcákban évszázados polgárházak és hangulatos cukrászdák várják a sétálókat.",
      "location": "Budai Várnegyed, Budapest",
      "bestTimeToVisit": "Napkeltekor a csendes teraszokért vagy alkonyatkor a kivilágított Dunáért",
      "insiderTip": "A Halászbástya alsó teraszai reggel 9 előtt és este 7 után szabadon látogathatók, és pont ugyanazt a lélegzetelállító panorámát kínálják."
    }
  },
  "hu-budapest-02": {
    "hu": {
      "title": "Széchenyi és Rudas történelmi gyógyfürdők",
      "shortDescription": "Gőzölgő ásványi medencék a Városliget neobarokk sárga udvaraitól a 16. századi török nyolcszögletű kupoláig.",
      "longDescription": "Budapest több mint száz természetes hőforrásra épült, így a fürdőkultúra a város mindennapi szertartása. A Széchenyi Gyógyfürdő szabadtéri gőzölgő medencéi és a Rudas Fürdő 1550-es évekbeli török kupolája valamint dunai panorámás tetőmedencéje két teljesen eltérő, mégis ikonikus magyar fürdőélményt nyújt.",
      "location": "Városliget és Gellért rakpart, Budapest",
      "bestTimeToVisit": "Hétköznap reggel 8 órakor vagy friss őszi-téli estéken",
      "insiderTip": "Vigyen saját papucsot és törölközőt – a medencék körül kötelező a papucs, a Rudas tetőmedencéjét pedig naplemente körül érdemes kipróbálni."
    }
  },
  "hu-budapest-03": {
    "hu": {
      "title": "Magyar Országház és esti Duna-korzó",
      "shortDescription": "Steindl Imre neogótikus remekműve és aranyórás séta a kivilágított pesti Duna-part mentén.",
      "longDescription": "A pesti rakpart ékköve, az Országház impozáns kupolája őrzi a magyar Szent Koronát. A vezetett parlamenti séta után a Duna-korzó és a Lánchíd esti fényei, vagy a 2-es villamos panorámaútvonala Budapest legemlékezetesebb építészeti élményét adják.",
      "location": "Kossuth Lajos tér és Duna-korzó, Budapest",
      "bestTimeToVisit": "Késő délutáni tárlatvezetés, majd séta naplemente után",
      "insiderTip": "Az Országház belső túráira napokkal előre érdemes online jegyet foglalni, személyi igazolvánnyal vagy útlevéllel érkezve."
    }
  },
  "hu-budapest-04": {
    "hu": {
      "title": "Nagy Vásárcsarnok és klasszikus pesti kávéházak",
      "shortDescription": "1897-es vasszerkezetű piac szegedi fűszerpaprikával és mangalicával, márványasztalos irodalmi kávéházakkal párosítva.",
      "longDescription": "A Fővám téri Nagy Vásárcsarnok Zsolnay-cserepes tetőzete alatt generációk óta sorakoznak a termelői standok, ahol fűszerpaprika, házi savanyúság és tokaji bor kapható. A közeli történelmi kávéházak – mint a Centrál vagy a Gerbeaud – tökéletesen őrzik a boldog békeidők budapesti kávéházi hangulatát.",
      "location": "Fővám tér és Belváros, Budapest",
      "bestTimeToVisit": "Hétköznap 8:30 és 10:30 között, még a déli tömeg előtt",
      "insiderTip": "A csarnok alagsorában találja a legjobb házi savanyúságokat, a klasszikus pesti kávéházakban pedig kérjen Dobos- vagy Eszterházy-tortát."
    }
  },
  "hu-budapest-05": {
    "hu": {
      "title": "Szentendre művészvárosa és a visegrádi Dunakanyar",
      "shortDescription": "Pasztell barokk sikátorok, Duna-parti galériák és dombtetőn őrködő királyi fellegvár a Dunakanyar felett.",
      "longDescription": "Budapesttől északra a Duna festői kanyart ír le a Visegrádi-hegység ölelésében. Szentendre macskaköves utcái, galériái és Duna-parti sétánya után Visegrád középkori Fellegvára nyújt lenyűgöző kilátást a folyóra és a környező erdőkre.",
      "location": "Szentendre és Visegrád, Dunakanyar",
      "bestTimeToVisit": "Tavasztól őszig hétköznap reggel indulva",
      "insiderTip": "Áprilistól októberig a MAHART menetrend szerinti dunai hajója Szentendrére és Visegrádra varázslatos vízi megérkezést kínál."
    }
  },
  "hu-balaton-01": {
    "hu": {
      "title": "Tihanyi Bencés Apátság és a levendulás félsziget",
      "shortDescription": "11. századi kéttornyú apátság a Balatonba nyúló vulkáni félszigeten, illatos levendulamezőkkel körülölelve.",
      "longDescription": "Az 1055-ben alapított Tihanyi Bencés Apátság kriptájában nyugszik I. András király, alapítólevele pedig a legrégebbi magyar nyelvű szavakat őrzi. A félsziget pereméről mindkét balatoni medence belátható, nyár elején pedig lila virágba borulnak a történelmi levendulások.",
      "location": "Tihanyi-félsziget, Balaton",
      "bestTimeToVisit": "Június közepén a levendulavirágzáskor vagy kora őszi napsütésben",
      "insiderTip": "Sétáljon le a Belső-tó mentén az Ófalu nádtetős házaihoz, és kóstoljon levendulás szörpöt vagy házi rétest a Pisky sétányon."
    }
  },
  "hu-balaton-02": {
    "hu": {
      "title": "Badacsonyi bazaltorgonák és vulkáni borteraszok",
      "shortDescription": "A Balaton északi partja fölé magasodó tanúhegyek, ahol ásványos Olaszrizling és ritka Kéknyelű terem.",
      "longDescription": "Az egykori vulkáni kürtők maradványaként emelkedő Badacsony bazaltos talaja és a tó vízfelületéről visszaverődő napfény karakteres fehérborokat ad. A dűlők között kanyargó Római út mentén családi pincészetek és panorámás borteraszok sorakoznak.",
      "location": "Badacsony, Balaton északi part",
      "bestTimeToVisit": "Szeptemberi szüret idején vagy derűs május–októberi délutánokon",
      "insiderTip": "Kóstolja meg a kizárólag itt őshonos Kéknyelű fajtát egy panorámás teraszon, és sétáljon fel a Kisfaludy-kilátóhoz naplemente előtt."
    }
  },
  "hu-balaton-03": {
    "hu": {
      "title": "Hévízi Gyógytó – természetes tündérrózsás termáltó",
      "shortDescription": "Európa legnagyobb biológiailag aktív természetes termáltava, ahol télen-nyáron nyílnak a tündérrózsák a 24–38 °C-os vízben.",
      "longDescription": "A Hévízi-tó mélyén fakadó geotermikus forrás néhány naponta teljesen kicseréli a tó ásványi anyagokban gazdag vizét. Télen párafelhő borítja a felszínt, nyáron pedig vörös és fehér indiai tündérrózsák között lebeghetnek a fürdőzők a csendes őspark ölelésében.",
      "location": "Hévíz, Balaton nyugati térség",
      "bestTimeToVisit": "Egész évben – ősszel és télen a gőzölgő víz különösen varázslatos",
      "insiderTip": "Béreljen egy egyszerű habszivacs úszógumit a bejáratnál, hogy könnyedén, pihenve lebeghessen a mély gyógyvízben."
    }
  },
  "hu-balaton-04": {
    "hu": {
      "title": "Balaton-felvidék és a Káli-medence kőfalvai",
      "shortDescription": "Védett pannon völgy meszelt kőházakkal, vulkáni kőtengerekkel és vasárnapi termelői piacokkal.",
      "longDescription": "A Balatontól pár kilométerre északra húzódó Káli-medencét gyakran nevezik a magyar Toszkánának. Köveskál, Mindszentkálla és Szentbékkálla csendes utcái, a kőtenger sziklái és a káptalantóti Liliomkert piac a vidéki Magyarország legkifinomultabb arcát mutatják.",
      "location": "Káli-medence, Balaton-felvidék",
      "bestTimeToVisit": "Vasárnap délelőtt a káptalantóti piac miatt, tavasztól kora őszig",
      "insiderTip": "Érkezzen 9 óra körül a Liliomkert piacra friss kovászos kenyérért, kecskesajtért és helyi mangalicasonkáért, majd ebédeljen Köveskálon."
    }
  },
  "hu-balaton-05": {
    "hu": {
      "title": "Keszthelyi Festetics-kastély és Helikon Könyvtár",
      "shortDescription": "Barokk főúri rezidencia Magyarország egyetlen épen megmaradt, több mint 80 000 kötetes főúri könyvtárával.",
      "longDescription": "A Festetics család keszthelyi kastélya elegáns parkjával, hintómúzeumával és faragott tölgyfa Helikon Könyvtárával a magyar arisztokrácia aranykorát idézi. A könyvtárterem ritka ősnyomtatványai és glóbuszai ma is eredeti helyükön láthatók.",
      "location": "Keszthely, Balaton",
      "bestTimeToVisit": "Délelőtt vagy kora délután, a nyári kastélyparki koncertek idején is remek",
      "insiderTip": "A kombinált jeggyel a történelmi hintókiállítás és a pálmaház is bejárható – szánjon legalább két nyugodt órát a látogatásra."
    }
  },
  "hu-tokaj-01": {
    "hu": {
      "title": "Tokaji történelmi vulkáni pincék és aszúkóstoló",
      "shortDescription": "Évszázados riolittufa pincelabirintusok nemes pincepenésszel, száraz Furminttal és aranyszínű Tokaji Aszúval.",
      "longDescription": "A világ első zárt borvidéke (1737) a Bodrog és a Tisza találkozásánál születő őszi ködöknek köszönheti a nemesrothadást. A sötét vulkáni tufába vájt pincékben gönci hordókban érlelődik a száraz Furmint, a Szamorodni és a világhírű 5–6 puttonyos Tokaji Aszú.",
      "location": "Tokaj, Tokaj-Hegyalja",
      "bestTimeToVisit": "Ősszel a szüret idején, de a hűvös pincék egész évben látogathatók",
      "insiderTip": "Foglaljon előre vezetett kóstolót egy családi pincészetnél, és a híres aszú mellett mindenképp kóstoljon dűlőszelektált száraz Furmintot is."
    }
  },
  "hu-tokaj-02": {
    "hu": {
      "title": "Bodrogzug ártéri vízivilág és Kopasz-hegyi kilátás",
      "shortDescription": "Tükörsima holtágak és galériaerdők a Bodrog és a Tisza összefolyásánál, a vulkáni Kopasz-hegy lábánál.",
      "longDescription": "A Tokaji-hegy lábánál elterülő Bodrogzug védett vizes élőhelye kenuval vagy csendes elektromos csónakkal fedezhető fel legjobban. A nádasok és fűzfák között kócsagok, jégmadarak és hódok élnek, miközben a háttérben a híres szőlőhegy sziluettje emelkedik.",
      "location": "Tokaj és Bodrogzug, Zemplén",
      "bestTimeToVisit": "Májustól szeptemberig kora reggel vagy naplemente előtt",
      "insiderTip": "Béreljen kenut a tokaji vízitúra-kikötőben kora reggel, amikor a folyó tükörsima és a madárvilág a legaktívabb."
    }
  },
  "hu-tokaj-03": {
    "hu": {
      "title": "Sárospataki Rákóczi-vár és Református Kollégium Könyvtára",
      "shortDescription": "Késő reneszánsz vízivár a Bodrog partján és Közép-Európa egyik leglenyűgözőbb klasszicista nagykönyvtára.",
      "longDescription": "A Bodrog partján álló Vörös-torony és a Rákóczi-vár a magyar szabadságharcok történelmi jelképe. Néhány perc sétára található az 1531-ben alapított Sárospataki Református Kollégium, amelynek lenyűgöző Nagykönyvtára ritka kódexeket és ősnyomtatványokat őriz.",
      "location": "Sárospatak, Tokaj és Zemplén",
      "bestTimeToVisit": "Egész évben; a várkert tavasszal és kora ősszel a legszebb",
      "insiderTip": "Ellenőrizze előre a Kollégium Nagykönyvtárának nyitvatartását, mivel sok hétfőn zárva tart – a belső galéria kihagyhatatlan."
    }
  },
  "hu-tokaj-04": {
    "hu": {
      "title": "Hercegkúti UNESCO pincesorok (Kőporosi és Gombos-hegyi)",
      "shortDescription": "Négy emeletben sorakozó, háromszögletű kőpincék zöld domboldalakba ágyazva – Európa egyik legfotogénebb borfaluja.",
      "longDescription": "A Sárospatak melletti sváb gyökerű Hercegkút domboldalait közel százötven szimmetrikus, kőből rakott pincetorok díszíti. A UNESCO világörökség részét képező Gombos-hegyi és Kőporosi pincesorokon a helyi borászok szívesen fogadják az előre bejelentkező vendégeket.",
      "location": "Hercegkút, Tokaj-Hegyalja",
      "bestTimeToVisit": "Késő délutáni aranyszínű fényekben, áprilistól novemberig",
      "insiderTip": "Sétáljon fel a Gombos-hegyi pincesor feletti kálvária-dombra a klasszikus, képeslapszerű kilátásért a zöld pinceháztetőkre."
    }
  },
  "hu-tokaj-05": {
    "hu": {
      "title": "Mád történelmi borfalu és a 1795-ös zsinagóga",
      "shortDescription": "Grand cru vulkáni dűlők ölelésében fekvő barokk borfalu és Magyarország egyik legszebben felújított késő barokk zsinagógája.",
      "longDescription": "Mád a Tokaji borvidék egyik legelismertebb szárazboros központja, amelyet olyan híres dűlők öveznek, mint a Szent Tamás és a Betsek. A falu szívében álló, 1795-ben épült copf stílusú zsinagóga és rabbiház a régió egykori borkereskedő zsidó közösségének örökségét őrzi.",
      "location": "Mád, Tokaj-Hegyalja",
      "bestTimeToVisit": "Csütörtöktől vasárnapig, amikor a borbisztrók és a zsinagóga is nyitva tart",
      "insiderTip": "Párosítsa a zsinagóga látogatását egy előre egyeztetett mádi dűlőtúrával és kóstolóval egy családi birtokon."
    }
  },
  "hu-eger-01": {
    "hu": {
      "title": "Egri Vár, barokk belváros és az oszmán minaret",
      "shortDescription": "Történelmi fellegvár pasztell barokk terek, a Líceum Könyvtár és Európa legészakibb török minaretje fölött.",
      "longDescription": "Az 1552-es ostromról híres Egri Vár falairól páratlan kilátás nyílik a város barokk templomtornyaira. A Dobó tér, az Egri Bazilika, a Líceum freskókkal díszített Főegyházmegyei Könyvtára és a 40 méteres török minaret egyetlen kényelmes gyalogos körsétával bejárható.",
      "location": "Eger belváros",
      "bestTimeToVisit": "Tavasszal és ősszel délelőtt, a belváros nyugodt sétájához",
      "insiderTip": "A Líceum legfelső szintjén található 18. századi Camera Obscura tiszta időben élőben vetíti ki Eger utcáit egy fehér asztalra."
    }
  },
  "hu-eger-02": {
    "hu": {
      "title": "Szépasszony-völgyi történelmi pincesor",
      "shortDescription": "Patkó alakú völgy közel kétszáz riolittufába vájt borospincével, bársonyos Egri Bikavérrel és friss Egri Csillaggal.",
      "longDescription": "Eger belvárosától rövid sétára nyílik a Szépasszony-völgy, ahol több száz éve érlelik a borokat a puha vulkáni kőzetbe faragott pincékben. A kézműves családi pincészeteknél egyszerre ismerheti meg az elegáns Egri Csillag fehér házasítást és a testes Egri Bikavért.",
      "location": "Szépasszony-völgy, Eger",
      "bestTimeToVisit": "Késő délutántól estig, különösen ősszel",
      "insiderTip": "Keresse a völgy elismert családi pincészeteit, amelyek palackozott Superior és Grand Superior tételeket is kínálnak pohárra."
    }
  },
  "hu-eger-03": {
    "hu": {
      "title": "Lillafüredi Palotaszálló, Hámori-tó és a Bükk ösvényei",
      "shortDescription": "Függőkertek, meseszerű neoreneszánsz kastélyszálló a smaragdzöld Hámori-tó felett és erdei kisvasút.",
      "longDescription": "A Bükk sűrű bükkerdői között megbújó Lillafüred a romantikus magyar hegyvidék jelképe. A Palotaszálló teraszos függőkertjei, a Szinva-vízesés, az Anna-mésztufabarlang és a Hámori-tavon való csónakázás tökéletes egynapos természeti feltöltődést kínál.",
      "location": "Lillafüred és Bükk-hegység",
      "bestTimeToVisit": "Októberi őszi lombszíneződéskor vagy hűs nyári napokon",
      "insiderTip": "Utazzon egy szakaszt a Lillafüredi Állami Erdei Vasúttal Garadna felé, majd ebédeljen friss bükki pisztrángot a pisztrángtelepen."
    }
  },
  "hu-eger-04": {
    "hu": {
      "title": "Hortobágyi puszta és a Kilenclyukú híd",
      "shortDescription": "Európa legnagyobb összefüggő természetes füves pusztája – UNESCO világörökség racka juhokkal, szürkemarhákkal és csikósokkal.",
      "longDescription": "A Hortobágyi Nemzeti Park végtelen horizontja, gémeskútjai és a 19. századi Kilenclyukú kőhíd a magyar pásztorhagyomány élő emlékműve. A pusztai szafarin őshonos magyar szürkemarhák, csavart szarvú rackák és a csikósok lovas bemutatói kelnek életre.",
      "location": "Hortobágyi Nemzeti Park",
      "bestTimeToVisit": "Tavasszal és ősszel – októberben több tízezer daru vonulása figyelhető meg",
      "insiderTip": "Ősszel foglaljon naplementés darules-túrát a nemzeti park szakvezetőivel, és kóstoljon bográcsos gulyást a Hortobágyi Csárdában."
    }
  },
  "hu-eger-05": {
    "hu": {
      "title": "Hollókő – UNESCO palóc ófalu",
      "shortDescription": "Élő világörökségi dombvidéki falu 67 fehérre meszelt, fa tornácos parasztházzal egy 13. századi kővár alatt.",
      "longDescription": "A Cserhát lankái között megbújó Hollókő nem skanzen, hanem ma is lakott, 17–18. századi hangulatát őrző palóc falu. A fehérre meszelt tornácos házakban kézműves műhelyek, szövőház és helyi sajtkészítők várják a látogatókat a középkori várrom árnyékában.",
      "location": "Hollókő, Nógrád megye",
      "bestTimeToVisit": "Hétköznap vagy kora hétvégi délelőttön tavasztól őszig",
      "insiderTip": "Sétáljon fel a falu fölötti középkori Hollókői Várba a Cserhát panorámájáért, majd kóstoljon házi palóc levest az ófaluban."
    }
  },
  "hu-pecs-01": {
    "hu": {
      "title": "Pécsi Ókeresztény Sírkamrák és a Dzsámi",
      "shortDescription": "4. századi római festett sírkamrák egy mediterrán hangulatú főtér alatt, rézkupolás török dzsámival koronázva.",
      "longDescription": "Pécs kétezer éves történelme egyetlen séta alatt tárul fel: az UNESCO világörökség részét képező római kori Sopianae festett sírkamrái fölött áll a négy tornyú székesegyház és a Széchenyi teret uraló Gázi Kászim pasa dzsámija, amely ma keresztény templomként működik.",
      "location": "Széchenyi tér és Dóm tér, Pécs",
      "bestTimeToVisit": "Egész évben; a déli mediterrán mikroklíma tavasszal és ősszel különösen kellemes",
      "insiderTip": "A Cella Septichora Látogatóközpont üvegpadlóján sétálva felülről és belülről is megcsodálhatja az 1600 éves ókeresztény freskókat."
    }
  },
  "hu-pecs-02": {
    "hu": {
      "title": "Zsolnay Kulturális Negyed és az eozin porcelán öröksége",
      "shortDescription": "Megújult 19. századi kerámiagyári negyed smaragd-arany színjátszó Zsolnay eozin remekművekkel és kézműves műhelyekkel.",
      "longDescription": "A Zsolnay család egykori gyártelepe ma Pécs vibráló művészeti központja, ahol a titkos eozinmáz-technológiával készült szecessziós kerámiák, a Gyugyi-gyűjtemény és a családi mauzóleum mellett galériák, kávézók és kézműves boltok működnek.",
      "location": "Zsolnay Kulturális Negyed, Pécs",
      "bestTimeToVisit": "Keddtől vasárnapig 10:00–17:00 között (a kiállítások hétfőn zárva)",
      "insiderTip": "Ne hagyja ki a dombtetőn álló Zsolnay Mauzóleumot – az eozin oroszlánok őrizte sírkápolna a negyed legszebb rejtett ékköve."
    }
  },
  "hu-pecs-03": {
    "hu": {
      "title": "Villányi történelmi pincesor és siklósi pincék",
      "shortDescription": "Magyarország legnaposabb vörösborvidéke sváb pincesorral, bársonyos Cabernet Franc és Kékfrankos borokkal.",
      "longDescription": "A Villányi-hegység déli, mediterrán lejtőin születnek Magyarország legteltebb vörösborai, élükön a védett eredetű Villányi Franc-nal. A műemléki pincesor macskaköves utcáján generációs borászatok és fine dining borbirtokok sorakoznak egymás mellett.",
      "location": "Villány és Villánykövesd, Baranya",
      "bestTimeToVisit": "Szeptember–november között vagy napsütéses tavaszi hétvégéken",
      "insiderTip": "Álljon meg a közeli Villánykövesd háromszintes, mesebeli színes pincesoránál is egy fotóra és egy nyugodt kóstolóra."
    }
  },
  "hu-pecs-04": {
    "hu": {
      "title": "Mecsek erdei gerince és az Orfűi-tavak",
      "shortDescription": "Gesztenyés és bükkös mészkőhegyek közvetlenül Pécs felett, kristálytiszta karszttavakkal és működő vízimalommal.",
      "longDescription": "Pécstől északra percek alatt a Mecsek hűs erdőibe érünk, ahonnan panorámás ösvények vezetnek az Orfűi-tavak völgyébe. Nyáron kajakozás és strandolás, egész évben pedig az Orfűi Malmok működő vízimalma és házi kovászos péksége teszi különlegessé a kirándulást.",
      "location": "Mecsek és Orfű, Baranya",
      "bestTimeToVisit": "Májustól októberig; tavasszal a medvehagyma-erdők illata felejthetetlen",
      "insiderTip": "Kóstoljon frissen sült kenyeret az Orfűi Malmok udvarán, ahol a gabonát ma is a történelmi vízimalom őrli."
    }
  },
  "hu-pecs-05": {
    "hu": {
      "title": "Harkányi kénes gyógyfürdő és a Siklósi Vár",
      "shortDescription": "Kétszáz éves ásványi kénes gyógypark Magyarország egyik legépebben megmaradt középkori dombtetői várával.",
      "longDescription": "A harkányi gyógyvíz egyedülálló karbonil-szulfid tartalma miatt kétszáz éve híres regeneráló hatásáról. Mindössze tíz perc autóútra emelkedik a Siklósi Vár, amelynek gótikus erkélyei, várkápolnája és bormúzeuma a középkori Dél-Dunántúlt idézi.",
      "location": "Harkány és Siklós, Baranya",
      "bestTimeToVisit": "Egész évben – ősszel és télen a termálmedencék különösen pihentetők",
      "insiderTip": "Délelőtt fedezze fel a Siklósi Várat és a helyi olaszrizlingeket, majd délután pihenjen a harkányi gyógypark meleg medencéiben."
    }
  },
  "hu-gyor-01": {
    "hu": {
      "title": "Pannonhalmi Főapátság, ezeréves könyvtár és arborétum",
      "shortDescription": "996 óta élő bencés kolostor a UNESCO világörökség listáján, 400 000 ősi kötettel és időtlen csenddel.",
      "longDescription": "Szent Márton hegyén több mint ezer éve élnek és dolgoznak bencés szerzetesek. A klasszicista Főkönyvtár 400 000 kötete, a korai gótikus bazilika, a kerengő és a panorámás arborétum a közép-európai szellemi örökség egyik legnemesebb szentélye.",
      "location": "Pannonhalma, Győr-Moson-Sopron",
      "bestTimeToVisit": "Egész évben; hétköznap délelőtt a legbékésebb a hangulat",
      "insiderTip": "A főapátsági séta után térjen be a domboldalban fekvő Viator étterembe vagy a bencés gyógynövénykertbe."
    }
  },
  "hu-gyor-02": {
    "hu": {
      "title": "Győr barokk belvárosa és a Káptalandomb",
      "shortDescription": "A „folyók városa”, ahol három folyó találkozik pasztell barokk sarokerkélyes polgárházak és a székesegyház kincstára alatt.",
      "longDescription": "A Mosoni-Duna, a Rába és a Rábca találkozásánál fekvő Győr történelmi belvárosa sétálva fedezhető fel a legjobban. A Káptalandombon álló székesegyházban őrzik Szent László király aranyozott hermáját, a Széchenyi tér barokk homlokzatai pedig nyáron kávézókkal telnek meg.",
      "location": "Belváros és Káptalandomb, Győr",
      "bestTimeToVisit": "Tavasztól őszig késő délután, a folyóparti sétához",
      "insiderTip": "Sétáljon ki a Radó-szigetre naplementekor, és fedezze fel a barokk utcák híres zárt sarokerkélyeit."
    }
  },
  "hu-gyor-03": {
    "hu": {
      "title": "Pannonhalmi Apátsági Pincészet és Levendula-lepárló",
      "shortDescription": "Modern gravitációs apátsági borászat, lila domboldali levendulamezők és kézműves bencés gyógynövény-készítmények.",
      "longDescription": "A bencés szerzetesek ezeréves borkészítési és gyógynövényes hagyományát ötvözi a Pannonhalmi Főapátság modern pincészete és gyógynövénykertje. Nyáron a levendulás és a lepárló illata tölti be a domboldalt, a pincében pedig elegáns Rajnai Rizling és Pinot Noir kóstolható.",
      "location": "Pannonhalma",
      "bestTimeToVisit": "Június–július a levendulavirágzás miatt, borkóstolóra egész évben",
      "insiderTip": "A bencés gyógynövénykert boltjában valódi apátsági levendulaolaj, gyógyteák és kézműves csokoládé is kapható."
    }
  },
  "hu-gyor-04": {
    "hu": {
      "title": "Soproni Tűztorony és Kékfrankos borozók",
      "shortDescription": "Autómentes patkó alakú óváros római falakon, barokk Tűztoronnyal és hangulatos boltozatos poncichter borozókkal.",
      "longDescription": "Sopron középkori belvárosa Magyarország egyik legépebben megőrzött történelmi városközpontja. A híres Tűztorony körerkélyéről az Alpokalja lankáiig ellátni, a környező utcákban pedig a hagyományos poncichter borozókban ásványos soproni Kékfrankost töltenek.",
      "location": "Belváros, Sopron",
      "bestTimeToVisit": "Egész évben; ősszel a szüret idején különösen hangulatos",
      "insiderTip": "Keressen egy hagyományos fenyőágas vagy szőlőkoszorús „buschenschank” borozót a belvárosban helyi Kékfrankoshoz és házi pogácsához."
    }
  },
  "hu-gyor-05": {
    "hu": {
      "title": "Fertődi Esterházy-kastély és a Fertő-tó nádasai",
      "shortDescription": "Rokokó dísztermek, ahol Joseph Haydn három évtizeden át alkotott, UNESCO sztyepptavi nádasokkal és kerékpárutakkal.",
      "longDescription": "A „magyar Versailles”-ként ismert fertődi Esterházy-kastély 126 dísztermével és szimmetrikus franciakertjével a barokk-rokokó pompa csúcsa – itt komponált harminc éven át Joseph Haydn. A közeli Fertő-tó nádasaiban vezetett kerékpár- és madármegfigyelő utak kanyarognak.",
      "location": "Fertőd és Fertő-tó",
      "bestTimeToVisit": "Májustól szeptemberig a nyíló rózsakert és a Haydn-koncertek idején",
      "insiderTip": "Nyáron figyelje a kastély Haydn-teremében rendezett kamarazenei koncerteket, és tegyen egy rövid bringakört a Fertő-tó partján."
    }
  }
}
$hu_wave1_payload$::jsonb;

  v_rs_payload CONSTANT JSONB := $rs_wave1_payload$
{
  "2": {
    "hu": {
      "title": "Manasija kolostor",
      "shortDescription": "Tizenegy masszív toronnyal erődített 15. századi kolostor, a resavai írásbeliség és a moravai iskola remekműve.",
      "longDescription": "Stefan Lazarević despota alapította 1407 és 1418 között. A tizenegy tornyos falrendszer mögött álló Szentháromság-templom 15. századi freskói és a híres resavai másolóműhely a balkáni középkor kiemelkedő emlékei.",
      "location": "Despotovac"
    }
  },
  "28": {
    "hu": {
      "title": "Rtanj-hegy és Sokobanja",
      "shortDescription": "A piramis formájú Rtanj-hegy endemikus hegyi teája és Sokobanja termálvizes, hegyi levegős pihenése.",
      "longDescription": "Az 1565 méteres Šiljak csúcsig magasodó Rtanj-hegy jellegzetes mészkő formájáról és a lejtőin termő rtanji hegyi teáról (Satureja montana) ismert, míg a közeli Sokobanja évszázados fürdőhagyománnyal várja a látogatókat.",
      "location": "Kelet-Szerbia"
    }
  },
  "53": {
    "hu": {
      "title": "Kaptárlevegős apiterápia",
      "shortDescription": "Csendes vidéki méhészetekben átélhető hagyományos balkáni jólléti rituálé aktív kaptárak levegőjével.",
      "longDescription": "A speciális faházakban a látogatók az aktív kaptárak természetes propoliszban, méhviaszban és illóolajokban gazdag mikroklímáját lélegezhetik be nyugodt, természetközeli környezetben.",
      "location": "Szerbia vidéki régiói"
    }
  },
  "73": {
    "hu": {
      "title": "A Fruška Gora kolostori gyógynövénytárai",
      "shortDescription": "Kolostori gyógynövény-hagyomány és természetes készítmények a Fruška Gora gazdag flórájából.",
      "longDescription": "A Fruška Gora aktív ortodox kolostorai évszázadok óta őrzik a balkáni gyógynövényismeretet. A kovilji és krušedoli kolostori patikákban hagyományos receptek alapján készült tinktúrák, kolostori méz és gyógyteák találhatók.",
      "location": "Fruška Gora kolostorai"
    }
  },
  "90": {
    "hu": {
      "title": "Egészségügyi csomag: Sokobanja légúti és gyógynövényes regeneráló program",
      "shortDescription": "Kelet-Szerbia híres klimatikus fürdőhelye légúti regenerációra, ásványi levegővel és gyógynövény-hagyománnyal.",
      "longDescription": "Sokobanja Szerbia legrégebbi légúti klimatikus gyógyhelye, amely a Rtanj-hegy lábánál ötvözi a balneológiát, a nyugodt hegyi környezetet és a térség hagyományos gyógynövénykultúráját.",
      "location": "Kelet-Szerbia"
    }
  },
  "111": {
    "hu": {
      "title": "Erdős hegyvidéki menedék (Golija-hegy)",
      "shortDescription": "Szerbia legsűrűbben erdősült UNESCO bioszféra-rezervátuma lucfenyvesekkel, hegyi patakokkal és békés falvakkal.",
      "longDescription": "A Golija-hegység kivételes ökológiai értéke miatt UNESCO bioszféra-rezervátum. A Jankov Kamen csúcsa alatt húzódó tiszta hegyi rétek, erdők és hagyományos falvak lassú, elmélyült pihenést kínálnak.",
      "location": "Golija bioszféra-rezervátum"
    }
  },
  "116": {
    "hu": {
      "title": "A Tara kéziratösvénye (Rača kolostor)",
      "shortDescription": "Szelíd erdei sétaút a Tara Nemzeti Parkban a 13. századi Rača kolostortól a Lađevac forrásig.",
      "longDescription": "A csendes ösvény a Rača kolostortól indul, amely az oszmán korszakban a szerb kéziratos hagyomány egyik őrzője volt, majd tiszta hegyi patak és bükkösök mentén vezet a smaragdzöld Lađevac forráshoz.",
      "location": "Tara Nemzeti Park"
    },
    "de": {
      "title": "Taras Handschriftenpfad (Kloster Rača & Waldlandschaft)",
      "shortDescription": "Ein ruhiger Waldweg im Nationalpark Tara verbindet das historische Kloster Rača aus dem 13. Jahrhundert mit der klaren Quelle Lađevac.",
      "longDescription": "Dieser stille Pfad beginnt am Kloster Rača, das während der osmanischen Zeit als bedeutendes Zentrum serbischer Handschriftenkultur bekannt war. Entlang des kristallklaren Flusses Rača führt der Weg durch dichte Buchen- und Fichtenwälder bis zur smaragdgrünen Quelle Lađevac.",
      "location": "Nationalpark Tara"
    },
    "es": {
      "title": "El sendero de los manuscritos de Tara (Monasterio de Rača)",
      "shortDescription": "Un suave sendero forestal en el Parque Nacional Tara que une el histórico monasterio de Rača con claros manantiales de montaña.",
      "longDescription": "Esta ruta serena parte del monasterio de Rača, fundado en el siglo XIII y célebre por preservar la escritura cirílica serbia. El camino bordea el río Rača entre bosques de hayas y abetos hasta el manantial esmeralda de Lađevac.",
      "location": "Parque Nacional Tara"
    },
    "ru": {
      "title": "Тропа рукописей Тары (монастырь Рача и лесная долина)",
      "shortDescription": "Спокойная лесная тропа в национальном парке Тара, соединяющая древний монастырь Рача с чистыми горными источниками.",
      "longDescription": "Маршрут начинается у монастыря Рача XIII века, прославившегося сохранением рукописной традиции. Тропа идёт вдоль прозрачной реки Рача через буковые и еловые леса к изумрудному источнику Ладжевац.",
      "location": "Национальный парк Тара"
    }
  },
  "121": {
    "hu": {
      "title": "A királyok völgye (Középkori Szerbia útja)",
      "shortDescription": "Mély kulturális felfedezőút az Ibar völgyében, a középkori szerb állam királyi kolostorain át.",
      "longDescription": "Az Ibar folyó völgyében kanyargó válogatott útvonal olyan UNESCO-védett középkori alapításokhoz vezet, mint a Studenica és a Sopoćani kolostorok, világhírű freskóikkal, márványfaragásaikkal és királyi sírjaikkal.",
      "location": "Raška régió"
    }
  },
  "122": {
    "hu": {
      "title": "Szerbia alapjai (Stari Ras és Szent Péter-templom)",
      "shortDescription": "Lépjen be Szerbia legrégebbi fennmaradt keresztény templomába a középkori Ras erőd romjai mellett.",
      "longDescription": "A Novi Pazar melletti 9. századi Szent Péter-templom (Petrova crkva) UNESCO világörökségi helyszín, amely a Nemanjić-állam korai gyűléseinek adott otthont a közeli Stari Ras romjaival együtt.",
      "location": "Novi Pazar"
    }
  },
  "128": {
    "hu": {
      "title": "A Fruška Gora kolostorai",
      "shortDescription": "Csendes erdei utak mentén megbúvó történelmi ortodox kolostorok a Fruška Gora Nemzeti Parkban.",
      "longDescription": "A „szerb szent hegyként” emlegetett Fruška Gora erdős lankáin olyan kolostorok sorakoznak, mint Krušedol és Novo Hopovo, barokk harangtornyokkal, békés udvarokkal és régi freskókkal.",
      "location": "Fruška Gora"
    }
  },
  "132": {
    "hu": {
      "title": "Bor a kőpincék között (Rajačke pimnice alkonyatkor)",
      "shortDescription": "Mintegy 270 kézzel faragott mészkő borospince időtlen faluja Kelet-Szerbiában, helyi Prokupac és Tamjanika borokkal.",
      "longDescription": "A 18–19. században épült kelet-szerbiai Rajačke pimnice kőpince-együttese kizárólag a borkészítésnek és érlelésnek épült. Alkonyatkor a szűk kőutcácskák és családi kóstolótermek különleges hangulatot árasztanak.",
      "location": "Rajac falu"
    },
    "de": {
      "title": "Wein zwischen Steinkellern (Rajačke Pimnice in der Abenddämmerung)",
      "shortDescription": "Ein zeitloses Dorf aus rund 270 handbehauenen Kalksteinkellern in Ostserbien — für Verkostungen lokaler Prokupac- und Tamjanika-Weine.",
      "longDescription": "Die Rajačke Pimnice im Osten Serbiens sind ein einzigartiges Ensemble aus dem 18. und 19. Jahrhundert, das getrennt vom Wohndorf ausschließlich der Weinherstellung und Reifung dient. In der Abenddämmerung laden die schmalen Steingassen und familiären Probierkeller zu einer stillen Begegnung mit alter Weinkultur ein.",
      "location": "Dorf Rajac"
    },
    "es": {
      "title": "Vino entre bodegas de piedra (Rajačke Pimnice al atardecer)",
      "shortDescription": "Una aldea atemporal de unas 270 bodegas de piedra caliza dedicadas exclusivamente al vino, donde degustar Prokupac y Tamjanika.",
      "longDescription": "Las Rajačke Pimnice, en el este de Serbia, forman un conjunto arquitectónico único construido en piedra caliza en los siglos XVIII y XIX solo para elaborar y envejecer vino. Al anochecer, sus callejuelas y bodegas familiares invitan a una degustación pausada.",
      "location": "Aldea de Rajac"
    },
    "ru": {
      "title": "Вино среди каменных погребов (Раячке Пимнице на закате)",
      "shortDescription": "Неподвластная времени деревня из примерно 270 каменных винных погребов, где пробуют местные Прокупац и Тамьянику.",
      "longDescription": "Раячке Пимнице на востоке Сербии — уникальный комплекс из известняковых погребов XVIII–XIX веков, построенных отдельно от жилых домов исключительно для виноделия. В сумерках узкие каменные улочки и семейные дегустационные залы дарят особую тишину.",
      "location": "Деревня Раяц"
    }
  },
  "G-01": {
    "hu": {
      "title": "Zlakusai kézi fazekasműhelyek",
      "shortDescription": "UNESCO-védett kézi korongos agyag- és kalcitfazekasság nyílt fatüzű égetéssel Zlakusa faluban.",
      "longDescription": "Zlakusa évszázados fazekashagyományában a mesterek természetes agyagot és őrölt kalcitot formáznak lassú kézi korongon, majd nyílt tűzön égetik ki a hagyományos főzőedényeket.",
      "location": "Zlakusa / Užice"
    },
    "de": {
      "title": "Handgedrehte Töpferei-Werkstätten in Zlakusa",
      "shortDescription": "Entdecken Sie die UNESCO-geschützte Töpfereitechnik von Zlakusa aus Ton und gemahlenem Kalzit, geformt auf Handtöpferscheiben und im offenen Holzfeuer gebrannt.",
      "longDescription": "Die Töpferei von Zlakusa steht für eine seit Jahrhunderten ununterbrochene Handwerkstradition in Westserbien. Meistertöpfer mischen Naturton mit grob gemahlenem Kalzit, formen Gefäße auf langsamen Handscheiben und brennen sie im offenen Holzfeuer.",
      "location": "Zlakusa / Užice"
    },
    "es": {
      "title": "Talleres de alfarería manual de Zlakusa",
      "shortDescription": "Descubre la antigua técnica de cerámica de Zlakusa, moldeada a mano con arcilla y calcita y cocida en fuego abierto de leña.",
      "longDescription": "La alfarería de Zlakusa conserva una tradición centenaria del oeste de Serbia reconocida por la UNESCO. Los maestros combinan arcilla natural y calcita molida en tornos manuales antes de cocer las piezas al aire libre.",
      "location": "Zlakusa / Užice"
    },
    "ru": {
      "title": "Гончарные мастерские Злакусы",
      "shortDescription": "Откройте древнюю технику ручной керамики Злакусы из глины и кальцита с обжигом на открытом дровяном огне.",
      "longDescription": "Гончарное дело Злакусы — живая многовековая традиция Западной Сербии, включённая в список ЮНЕСКО. Мастера смешивают природную глину с дроблёным кальцитом, формуют посуду на ручном круге и обжигают её на открытом огне.",
      "location": "Злакуса / Ужице"
    },
    "zh": {
      "title": "兹拉库萨手工制陶工坊",
      "shortDescription": "探访列入联合国非遗名录的兹拉库萨古老制陶技艺：陶土与方解石手工拉坯，并以露天柴火烧制。",
      "longDescription": "兹拉库萨制陶是塞尔维亚西部延续数百年的活态手工艺。当地陶艺匠人将天然陶土与粗磨方解石混合，在慢速手动陶轮上塑形，再于露天柴火窑中烧制出传统炊具。",
      "location": "兹拉库萨 / 乌日策"
    }
  },
  "G-02": {
    "hu": {
      "title": "Piroti kelimszövő műhelyek",
      "shortDescription": "Kétoldalas, geometrikus mintázatú gyapjúkelimek szövése hagyományos függőleges szövőszékeken Pirotban.",
      "longDescription": "A délkelet-szerbiai piroti kelimszövés generációkon át őrzött népművészeti hagyomány: a mesterek hátoldal nélküli, gazdag szimbolikájú gyapjúszőnyegeket szőnek kézzel függőleges szövőszékeken.",
      "location": "Pirot"
    },
    "de": {
      "title": "Kelim-Webstühle in Pirot",
      "shortDescription": "Beobachten Sie Meisterweberinnen bei der Herstellung weltberühmter Pirot-Kelims an vertikalen Webstühlen mit beidseitiger geometrischer Ornamentik.",
      "longDescription": "Die Kelimweberei von Pirot zählt zu den bedeutendsten textilen Kulturerben Südostserbiens. Ohne Vorder- oder Rückseite von Hand an stehenden Webstühlen gefertigt, tragen die Teppiche überlieferte geometrische Motive und feine Naturwollfarben.",
      "location": "Pirot"
    },
    "es": {
      "title": "Telares de kilims de Pirot",
      "shortDescription": "Observa a maestras tejedoras crear los célebres kilims de Pirot en telares verticales con motivos geométricos reversibles.",
      "longDescription": "El tejido de kilims de Pirot es una joya del patrimonio cultural del sureste de Serbia. Tejidos a mano sin revés en telares verticales, cada pieza reúne símbolos ancestrales y lana de montaña cuidadosamente hilada.",
      "location": "Pirot"
    },
    "ru": {
      "title": "Ткацкие мастерские пиротских килимов",
      "shortDescription": "Понаблюдайте, как мастерицы вручную ткут знаменитые двусторонние пиротские килимы на вертикальных станках.",
      "longDescription": "Пиротское ковроткачество — выдающееся культурное наследие юго-восточной Сербии. Безлицевые шерстяные килимы с геометрическими обережными орнаментами создаются вручную по традициям, передающимся из поколения в поколение.",
      "location": "Пирот"
    },
    "zh": {
      "title": "皮罗特竖机挂毯工坊",
      "shortDescription": "近距离观赏织毯大师在传统竖式织机上以天然羊毛手工编织正反同纹的皮罗特几何基里姆挂毯。",
      "longDescription": "皮罗特基里姆织毯是塞尔维亚东南部极具代表性的文化遗产。工匠在竖式织机上纯手工织就正反无差、寓意丰富的几何纹样，延续世代相传的织造技艺。",
      "location": "皮罗特"
    }
  },
  "G-03": {
    "hu": {
      "title": "Kovačicai naiv festőműhelyek",
      "shortDescription": "A bánáti szlovák naiv festészet otthona: élénk olajfestmények és személyes látogatások a művészek műtermeiben.",
      "longDescription": "Kovačica a 20. század közepe óta a naiv festészet nemzetközileg elismert központja. Az otthoni műtermekben a látogatók aktív festőkkel találkozhatnak, akik a bánáti falusi életet és ünnepeket örökítik meg.",
      "location": "Kovačica / Bánát"
    },
    "de": {
      "title": "Ateliers der naiven Malerei in Kovačica",
      "shortDescription": "Tauchen Sie ein in die slowakische Künstlertradition von Kovačica und besuchen Sie private Ateliers voller farbenreicher Ölgemälde des Banater Landlebens.",
      "longDescription": "Seit Mitte des 20. Jahrhunderts ist Kovačica das bekannteste Zentrum slowakischer naiver Malerei in Serbien. In persönlichen Atelierbesuchen begegnen Reisende aktiven Künstlern und ihren detailreichen Darstellungen von Jahreszeiten, Trachten und Dorfleben.",
      "location": "Kovačica / Banat"
    },
    "es": {
      "title": "Talleres de pintura naíf en Kovačica",
      "shortDescription": "Sumérgete en la célebre comunidad de arte naíf eslovaco de Kovačica visitando talleres familiares llenos de óleos vibrantes.",
      "longDescription": "Desde mediados del siglo XX, Kovačica es el centro de referencia de la pintura naíf en Serbia. En sus estudios domésticos, los artistas retratan ciclos agrícolas, trajes populares y escenas del Banato con minucioso detalle.",
      "location": "Kovačica / Banato"
    },
    "ru": {
      "title": "Мастерские наивной живописи Ковачицы",
      "shortDescription": "Погрузитесь в самобытный мир словацкой наивной живописи Ковачицы и посетите домашние ателье художников.",
      "longDescription": "С середины XX века Ковачица известна как центр наивной живописи Сербии. В домашних мастерских путешественники знакомятся с действующими художниками, чьи яркие полотна запечатлели сельскую жизнь Баната.",
      "location": "Ковачица / Банат"
    },
    "zh": {
      "title": "科瓦契察素人画派工作室",
      "shortDescription": "走进闻名遐迩的科瓦契察斯洛伐克素人画乡，在艺术家家中画室欣赏描绘巴纳特乡村生活的浓郁油画。",
      "longDescription": "自20世纪中叶以来，科瓦契察一直是塞尔维亚自学成才素人画派的中心。访客可造访活跃画家的家庭工作室，感受四季农事、民族服饰与乡村节庆的生动笔触。",
      "location": "科瓦契察 / 巴纳特"
    }
  },
  "G-04": {
    "hu": {
      "title": "Zombori tamburakészítő műhelyek",
      "shortDescription": "Kézzel faragott vajdasági tamburák — a prímtől a basszprímig — hagyományos zombori hangszerkészítőknél.",
      "longDescription": "Zombor hangszerkészítő mesterei érlelt lucfenyőből, juharból és diófából faragják ki a vajdasági zenekultúra meleg hangú tamburáit, betekintést engedve a hagyományos hangszerépítésbe.",
      "location": "Zombor / Bácska"
    },
    "de": {
      "title": "Tamburica-Instrumentenbau in Sombor",
      "shortDescription": "Besuchen Sie Meisterwerkstätten in Sombor, in denen traditionelle Saiteninstrumente der Vojvodina in präziser Handarbeit gefertigt werden.",
      "longDescription": "Das musikalische Erbe Sombors lebt in den Werkstätten der Tamburica-Bauer fort. Aus abgelagertem Fichten-, Ahorn- und Walnussholz entstehen von Hand fein abgestimmte Klangkörper für die Musiktradition der Vojvodina.",
      "location": "Sombor / Bačka"
    },
    "es": {
      "title": "Talleres de lutería de tamburica en Sombor",
      "shortDescription": "Conoce a maestros lutieres en Sombor que construyen a mano los instrumentos de cuerda tradicionales de Voivodina.",
      "longDescription": "La tradición acústica de Sombor pervive en sus talleres de tamburica, donde maderas curadas de abeto, arce y nogal se tallan manualmente para lograr el timbre cálido característico de la música de Voivodina.",
      "location": "Sombor / Bačka"
    },
    "ru": {
      "title": "Мастерские создателей тамбуриц в Сомборе",
      "shortDescription": "Побывайте у мастеров-лютьеров в Сомборе, вручную создающих традиционные струнные инструменты Воеводины.",
      "longDescription": "Музыкальное наследие Сомбора живёт в мастерских по изготовлению тамбуриц. Из выдержанной ели, клёна и ореха мастера вручную вырезают деки и настраивают тёплое акустическое звучание инструментов.",
      "location": "Сомбор / Бачка"
    },
    "zh": {
      "title": "松博尔坦布里察制琴工坊",
      "shortDescription": "探访松博尔传统制琴大师工坊，了解伏伊伏丁那传统拨弦乐器坦布里察的手工雕琢与调音工艺。",
      "longDescription": "松博尔的声学工艺传承于手工制作坦布里察乐器的制琴工坊。匠人精选陈年云杉、枫木与胡桃木，手工雕刻面板并细致校准共鸣，成就伏伊伏丁那音乐温润清亮的音色。",
      "location": "松博尔 / 巴奇卡"
    }
  },
  "G-07": {
    "hu": {
      "title": "Niši ezüstfiligrán mesterműhelyek",
      "shortDescription": "Finom ezüstszálakból kézzel sodort, csipkeszerű ékszerek és bizánci gyökerű ötvösművészet Nišben.",
      "longDescription": "Niš a balkáni ezüstfiligrán-művészet egyik történelmi központja. A mesterműhelyekben a látogatók közelről követhetik, miként formálnak aprólékos türelemmel vékony ezüstszálakból finom dísztárgyakat és ékszereket.",
      "location": "Niš"
    },
    "de": {
      "title": "Meisterwerkstätten für Silberfiligran in Niš",
      "shortDescription": "Erleben Sie Meister des Silberfiligrans, die feinen Silberdraht in filigranen Schmuck mit byzantinischen Wurzeln verwandeln.",
      "longDescription": "Niš bewahrt eine lange Balkan-Tradition der Silberfiligrankunst. Mit feinstem Silberdraht, Pinzette und ruhiger Hand entstehen in den Werkstätten zarte Ornamente, Ohrringe und Broschen von hoher handwerklicher Präzision.",
      "location": "Niš"
    },
    "es": {
      "title": "Talleres maestros de filigrana de plata en Niš",
      "shortDescription": "Observa cómo maestros artesanos transforman finos hilos de plata en delicada joyería de filigrana de herencia bizantina.",
      "longDescription": "Niš es uno de los enclaves históricos de la filigrana de plata en los Balcanes. Mediante pinzas y finos hilos metálicos, los artesanos trenzan y sueldan piezas caladas de notable delicadeza.",
      "location": "Niš"
    },
    "ru": {
      "title": "Мастерские серебряной филиграни в Нише",
      "shortDescription": "Увидьте, как мастера-ювелиры сплетают тончайшую серебряную нить в ажурные украшения византийской традиции.",
      "longDescription": "Ниш хранит старинное балканское искусство серебряной филиграни. Работая с тонкой проволокой и миниатюрными инструментами, мастера вручную скручивают и спаивают изящные броши, серьги и орнаменты.",
      "location": "Ниш"
    },
    "zh": {
      "title": "尼什银丝花丝工艺大师工坊",
      "shortDescription": "观摩尼什金银细工大师将纤细银丝手工捻制焊接成蕾丝般精巧的饰品，领略源自拜占庭时期的工艺传承。",
      "longDescription": "尼什是巴尔干地区银丝花丝工艺的重要历史聚落。匠人手持细镊与小型焊具，以极大耐心将极细银丝编织、焊接成轻盈精致的耳饰与胸针。",
      "location": "尼什"
    }
  }
}
$rs_wave1_payload$::jsonb;

  v_ec_payload CONSTANT JSONB := $ec_wave1_payload$
{
  "EC-006": {
    "sr": {
      "journeyRationale": {
        "2": "Utvrđena manastirska celina iz 15. veka, poznata po freskama moravske škole i Resavskoj prepisivačkoj školi.",
        "116": "Manastir Rača u Nacionalnom parku Tara, gde šumske staze čuvaju sećanje na vekove prepisivanja rukopisa.",
        "121": "Kraljevske srednjovekovne zadužbine duž Ibra i Raške, čuvene po vizantijskim freskama i planinskom miru.",
        "122": "Ranosrednjovekovno jezgro Starog Rasa pod zaštitom UNESCO-a i najstarija očuvana crkva u Srbiji.",
        "128": "Šumoviti brežuljci Fruške gore koji čuvaju istorijske pravoslavne manastire i tiha dvorišta."
      }
    },
    "hu": {
      "visitorTakeaway": "Mindegyik kolostor a szerb szakrális művészet és a csendes vendégszeretet egy-egy külön fejezetét tárja fel. Egyéni látogatásként és többnapos körútként egyaránt időtlen élményt adnak.",
      "journeyRationale": {
        "2": "Tizenegy toronnyal erődített 15. századi kolostor a moravai iskola freskóival és a resavai másolóműhellyel.",
        "116": "A Tara Nemzeti Parkban álló Rača kolostor, ahol az erdei ösvények évszázados kéziratos hagyományt őriznek.",
        "121": "Királyi középkori alapítások az Ibar és a Raška völgyében, világhírű freskókkal és hegyi csenddel.",
        "122": "Az UNESCO-védett Stari Ras kora középkori központja és Szerbia legrégebbi fennmaradt kőtemploma.",
        "128": "A Fruška Gora erdős lankái között megbúvó történelmi ortodox kolostorok és békés udvarok."
      }
    },
    "de": {
      "visitorTakeaway": "Jedes dieser Klöster öffnet ein eigenes Kapitel serbischer Sakralkunst, Steinarchitektur und stiller Gastfreundschaft. Ob als einzelner Abstecher oder über mehrere Tage verbunden — diese Orte belohnen ein entschleunigtes Reisen.",
      "journeyRationale": {
        "2": "Befestigte Klosteranlage aus dem 15. Jahrhundert mit bedeutenden Fresken der Morava-Schule und der Schreibschule von Resava.",
        "116": "Das Kloster Rača im Nationalpark Tara, wo stille Waldwege an Jahrhunderte bewahrter Handschriftenkunst erinnern.",
        "121": "Mittelalterliche Königsstiftungen entlang der Täler von Ibar und Raška, berühmt für byzantinische Fresken und stille Berglandschaft.",
        "122": "UNESCO-geschützte frühmittelalterliche Wurzeln von Stari Ras zusammen mit der ältesten erhaltenen Steinkirche Serbiens.",
        "128": "Bewaldete Hügel der Fruška Gora mit historischen orthodoxen Klöstern, barocken Glockentürmen und ruhigen Innenhöfen."
      }
    },
    "es": {
      "visitorTakeaway": "Cada santuario revela un capítulo distinto del arte sacro y la hospitalidad serena de Serbia. Ya sea en una visita puntual o a lo largo de varios días, estos monasterios recompensan un ritmo tranquilo.",
      "journeyRationale": {
        "2": "Monasterio fortificado del siglo XV, célebre por sus frescos de la escuela de Morava y el escritorio de Resava.",
        "116": "El monasterio de Rača en el Parque Nacional Tara, rodeado de bosques ligados a siglos de manuscritos.",
        "121": "Fundaciones reales medievales en los valles del Ibar y Raška, célebres por sus frescos bizantinos y la calma serrana.",
        "122": "Núcleo altomedieval de Stari Ras, Patrimonio de la UNESCO, junto a la iglesia de piedra más antigua conservada en Serbia.",
        "128": "Colinas boscosas de Fruška Gora que resguardan monasterios ortodoxos históricos y patios de sereno silencio."
      }
    },
    "ru": {
      "visitorTakeaway": "Каждая святыня раскрывает отдельную главу сербского сакрального искусства и сдержанного гостеприимства. Эти места одинаково глубоко впечатляют как в коротком визите, так и в неспешном многодневном маршруте.",
      "journeyRationale": {
        "2": "Укреплённый монастырь XV века, знаменитый фресками моравской школы и ресавской книжной традицией.",
        "116": "Монастырь Рача в национальном парке Тара, где лесные тропы хранят память о веках переписки рукописей.",
        "121": "Королевские средневековые обители в долинах Ибара и Рашки с выдающимися фресками и горной тишиной.",
        "122": "Раннесредневековый Стари-Рас из списка ЮНЕСКО и древнейшая сохранившаяся каменная церковь Сербии.",
        "128": "Лесные склоны Фрушка-Горы, скрывающие исторические православные монастыри и тихие дворики."
      }
    },
    "zh": {
      "visitorTakeaway": "每一座修道院都承载着塞尔维亚宗教艺术、石构建筑与静谧待客之道的独特篇章。无论单独造访，还是串联成数日从容之旅，都值得放慢脚步细细体会。",
      "journeyRationale": {
        "2": "十五世纪堡垒式修道院建筑群，以摩拉瓦画派湿壁画与雷萨瓦抄经室著称。",
        "116": "位于塔拉国家公园深处的拉查修道院，林间小径延续着数百年手抄古卷的记忆。",
        "121": "隐于伊巴尔与拉什卡河谷的中世纪王室修道院，以拜占庭湿壁画与群山静谧闻名。",
        "122": "列入世界遗产的老拉斯早期遗址，毗邻塞尔维亚现存最古老的石建教堂。",
        "128": "掩映在弗鲁什卡山林海间的历史东正教修道院群，庭院清幽静谧。"
      }
    }
  },
  "EC-007": {
    "sr": {
      "journeyRationale": {
        "28": "Krečnjačka piramida Rtnja i Sokobanja, poznati po endemskom rtanjskom čaju i čistom planinskom vazduhu.",
        "53": "Mirni seoski pčelinjaci u kojima se doživljava prirodna aroma aktivnih košnica i tradicija sirovog meda.",
        "73": "Istorijske manastirske biljne apoteke koje čuvaju stare recepte za tinkture, manastirski med i lekovite čajeve.",
        "90": "Višednevni programi respiratornog oporavka i biljne nege u blagoj planinskoj klimi Sokobanje podno Rtnja.",
        "111": "Šumoviti UNESCO rezervat biosfere Golija — tihi planinski proplanci, četinarske šume i miran ritam sela."
      }
    },
    "hu": {
      "visitorTakeaway": "Mivel a gyógynövények virágzása és a vidéki méhészetek nyitvatartása az évszakokhoz igazodik, a jól megválasztott időpont különleges értéket ad az utazásnak. Concierge csapatunk segít a szezonális ütemezés és a helyi házigazdák összehangolásában.",
      "journeyRationale": {
        "28": "A Rtanj-hegy mészkőpiramisa és Sokobanja, az endemikus hegyi tea és a tiszta hegyvidéki levegő hazája.",
        "53": "Békés vidéki méhészetek, ahol az aktív kaptárak természetes aromája és a nyers hegyi méz hagyománya vár.",
        "73": "Történelmi kolostori gyógynövénytárak évszázados tinktúrákkal, kolostori mézzel és gyógytea-keverékekkel.",
        "90": "Többnapos légúti és gyógynövényes regeneráló tartózkodások Sokobanja enyhe hegyvidéki klímájában.",
        "111": "A sűrű erdőkkel borított Golija UNESCO bioszféra-rezervátum — csendes magashegyi rétek és lassú falusi ritmus."
      }
    },
    "de": {
      "visitorTakeaway": "Da Blütezeiten, Kräuterernte und ländliche Imkereien sanft dem Jahreslauf folgen, prägt der richtige Zeitpunkt jedes Erlebnis. Ob ein ruhiger zweistündiger Abstecher nahe Novi Sad oder mehrere stille Tage im Gebirge — unser Concierge stimmt Saison und Gastgeber gerne auf Ihre Pläne ab.",
      "journeyRationale": {
        "28": "Die markante Kalksteinpyramide des Rtanj und der Luftkurort Sokobanja — bekannt für endemischen Bergtee und klare Höhenluft.",
        "53": "Ruhige ländliche Imkereien, in denen Reisende das natürliche Aroma aktiver Bienenstöcke und ursprüngliche Honigtradition erleben.",
        "73": "Historische Klosterapotheken, die jahrhundertealte Kräutertinkturen, Klosterhonig und traditionelle Teemischungen bewahren.",
        "90": "Mehrtägige Kur- und Atemwegsaufenthalte im milden Bergklima von Sokobanja zu Füßen des Rtanj-Gebirges.",
        "111": "Das tief bewaldete UNESCO-Biosphärenreservat Golija mit stillen Bergwiesen, Fichtenwäldern und entschleunigtem Dorfleben."
      }
    },
    "es": {
      "visitorTakeaway": "Dado que las floraciones, las cosechas silvestres y las visitas a colmenares varían según la estación, elegir bien el momento enriquece cada encuentro. Nuestro Concierge puede ayudarte a coordinar fechas de temporada y anfitriones locales.",
      "journeyRationale": {
        "28": "La silueta caliza del monte Rtanj y Sokobanja, célebres por su té endémico de montaña y su aire limpio.",
        "53": "Colmenares rurales tranquilos donde respirar el microclima natural de las colmenas y conocer la miel cruda serrana.",
        "73": "Boticas monásticas históricas que conservan tinturas herbales centenarias, miel de monasterio e infusiones tradicionales.",
        "90": "Estancias de varios días dedicadas a la recuperación respiratoria y herbal en el clima suave de Sokobanja.",
        "111": "La reserva de la biosfera de Golija: praderas silenciosas, bosques profundos de abetos y vida rural pausada."
      }
    },
    "ru": {
      "visitorTakeaway": "Поскольку цветение лугов, сбор диких трав и работа сельских пасек зависят от сезона, удачно выбранное время делает визит особенно насыщенным. Консьерж поможет согласовать сезонность и встречи с местными хозяевами.",
      "journeyRationale": {
        "28": "Известняковая пирамида горы Ртань и курорт Сокобаня, прославленные эндемичным горным чаем и чистым воздухом.",
        "53": "Тихие сельские пасеки с природным микроклиматом живых ульев и традицией натурального горного мёда.",
        "73": "Исторические монастырские аптеки, бережно хранящие многовековые травяные настойки, монастырский мёд и сборы.",
        "90": "Многодневные программы дыхательного восстановления и траволечения в мягком горном климате Сокобани.",
        "111": "Биосферный заповедник ЮНЕСКО Голия — густые еловые леса, горные луга и неспешный уклад деревень."
      }
    },
    "zh": {
      "visitorTakeaway": "山野草木的花期与乡村蜂场的接待节奏随季节更迭，选择合适的时节会让旅程格外动人。无论是诺维萨德近郊的静谧半日，还是高山林间的数日慢居，我们的礼宾团队皆可协助您衔接时令与在地主人。",
      "journeyRationale": {
        "28": "石灰岩金字塔般的尔坦山与索科巴尼亚，以特有高山野茶与清冽山谷空气著称。",
        "53": "静谧的乡村蜂场体验，呼吸活态蜂箱的天然芳香并走近原生态高山蜂蜜传统。",
        "73": "历史悠久的修道院草本药房，延续数百年草本酊剂、修道院蜂蜜与天然草药茶配方。",
        "90": "坐落于尔坦山麓索科巴尼亚温和山谷气候中的多日呼吸调理与草本疗愈之旅。",
        "111": "森林葱郁的戈利亚联合国生物圈保护区，拥有高山草甸、冷杉密林与宁静村落。"
      }
    }
  },
  "EC-008": {
    "sr": {
      "journeyRationale": {
        "132": "Istorijsko selo kamenih vinskih podruma u istočnoj Srbiji, živo još od 18. veka.",
        "G-01": "Ručno rađena grnčarija od gline i kalcita u selu Zlakusa, upisana na UNESCO listu nematerijalnog nasleđa.",
        "G-02": "Dvostrani vuneni pirotski ćilimi tkani ručno na tradicionalnim vertikalnim razbojima.",
        "G-03": "Živi ateljei naivnog slikarstva u banatskoj Kovačici, prepoznatljivi po bogatim uljima na platnu.",
        "G-04": "Majstorske radionice u Somboru u kojima se ručno grade tradicionalne vojvođanske tambure.",
        "G-07": "Fini ručno upleteni srebrni filigran očuvan u majstorskim radionicama Niša."
      }
    },
    "hu": {
      "visitorTakeaway": "Ezek valódi, működő családi műhelyek és borospincék, nem kiállítótermek, ezért minden látogatás a mesterek mindennapi ritmusához igazodik. Az előzetes egyeztetés személyes, nyugodt fogadtatást biztosít.",
      "journeyRationale": {
        "132": "A 18. század óta élő kelet-szerbiai kő borospince-falu alkonyati borkóstolókkal.",
        "G-01": "UNESCO-védett kézi korongos agyag- és kalcitfazekasság Zlakusa falusi műhelyeiben.",
        "G-02": "Kétoldalas, kézzel szőtt gyapjúkelimek hagyományos függőleges szövőszékeken Pirotban.",
        "G-03": "Élő naiv festőműhelyek a bánáti szlovák hagyományairól ismert Kovačicában.",
        "G-04": "Hangszerkészítő mesterműhelyek Zomborban, ahol kézzel készülnek a hagyományos tamburák.",
        "G-07": "Finom, kézzel sodort ezüstfiligrán ötvösművészet niši mesterműhelyekben."
      }
    },
    "de": {
      "visitorTakeaway": "Diese Orte sind echte Familienwerkstätten und arbeitende Weinkeller statt inszenierter Schauräume — jeder Besuch folgt dem Rhythmus der Meisterinnen und Meister. Eine rechtzeitige Abstimmung ermöglicht eine ruhige, persönliche Begegnung.",
      "journeyRationale": {
        "132": "Historisches Dorf aus Kalkstein-Weinkellern im Osten Serbiens, lebendig seit dem 18. Jahrhundert.",
        "G-01": "UNESCO-geschützte Töpferei aus Ton und Kalzit auf Handscheiben in den Familienwerkstätten von Zlakusa.",
        "G-02": "Beidseitig handgewebte Wollkelims an traditionellen stehenden Webstühlen in Pirot.",
        "G-03": "Lebendige Ateliers slowakischer naiver Malerei im Banater Ort Kovačica.",
        "G-04": "Meisterwerkstätten in Sombor, in denen traditionelle Tamburica-Saiteninstrumente von Hand entstehen.",
        "G-07": "Feine, von Hand gedrehte Silberfiligrankunst in traditionsreichen Meisterateliers von Niš."
      }
    },
    "es": {
      "visitorTakeaway": "Se trata de talleres familiares y bodegas en pleno funcionamiento, no de salas montadas para turistas, por lo que cada visita sigue el pulso del artesano. Coordinar con antelación garantiza una acogida cercana y sin prisas.",
      "journeyRationale": {
        "132": "Histórica aldea de bodegas excavadas en piedra caliza en el este de Serbia, activa desde el siglo XVIII.",
        "G-01": "Alfarería manual de arcilla y calcita en Zlakusa, reconocida por la UNESCO como patrimonio vivo.",
        "G-02": "Kilims de lana tejidos a mano por ambas caras en telares verticales tradicionales de Pirot.",
        "G-03": "Estudios vivos de pintura naíf en Kovačica, corazón artístico de herencia eslovaca en el Banato.",
        "G-04": "Talleres de maestros lutieres en Sombor dedicados a construir a mano instrumentos de tamburica.",
        "G-07": "Delicada filigrana de plata trabajada a mano en talleres maestros de Niš."
      }
    },
    "ru": {
      "visitorTakeaway": "Это живые семейные мастерские и действующие погреба, а не выставочные залы, поэтому каждый визит следует ритму самих мастеров. Предварительное согласование подарит личный и неспешный приём.",
      "journeyRationale": {
        "132": "Историческая деревня каменных винных погребов на востоке Сербии, живая с XVIII века.",
        "G-01": "Гончарное искусство Злакусы из глины и кальцита на ручном круге, включённое в список ЮНЕСКО.",
        "G-02": "Двусторонние шерстяные пиротские килимы ручного ткачества на вертикальных станках.",
        "G-03": "Действующие мастерские наивной живописи в Ковачице — центре словацкой традиции Баната.",
        "G-04": "Мастерские лютьеров в Сомборе, где вручную создают традиционные струнные тамбурицы.",
        "G-07": "Тончайшая ручная серебряная филигрань, сохраняемая в мастерских Ниша."
      }
    },
    "zh": {
      "visitorTakeaway": "这些都是仍在日常运转的家族工坊与石砌酒窖，而非舞台化的陈列馆，每一次造访都与匠人真实的工作节奏相伴。提前预约能为您换来从容而真诚的面对面交流。",
      "journeyRationale": {
        "132": "始建于18世纪、至今仍在酿酒的塞尔维亚东部山坡石砌酒窖村落。",
        "G-01": "兹拉库萨村落工坊中延续的世界非遗手工陶土与方解石拉坯工艺。",
        "G-02": "皮罗特传统竖式织机上手工织就的正反同纹羊毛基里姆挂毯。",
        "G-03": "巴纳特斯洛伐克文化小镇科瓦契察仍在创作中的素人画派家庭工作室。",
        "G-04": "松博尔制琴大师工坊，手工雕琢伏伊伏丁那传统拨弦乐器坦布里察。",
        "G-07": "尼什大师工坊中代代相传的精巧手工银丝花丝工艺。"
      }
    }
  }
}
$ec_wave1_payload$::jsonb;

  v_missing_hu_ids TEXT[];
  v_missing_rs_ids TEXT[];
  v_null_country_target_ids TEXT[];
  v_missing_ec_ids TEXT[];
  v_published_pilots TEXT[];

  v_source_id TEXT;
  v_locales JSONB;
  v_lang TEXT;
  v_fields JSONB;
  v_field TEXT;
  v_val TEXT;

  v_col_id TEXT;
  v_patch JSONB;
  v_stop_id TEXT;
  v_stop_note TEXT;

  v_rec RECORD;
  v_col RECORD;
  v_orig_tr JSONB;
  v_new_tr JSONB;
  v_orig_lang_obj JSONB;
  v_lang_obj JSONB;
  v_orig_jr_obj JSONB;
  v_jr_obj JSONB;

  v_row_tr_was_null BOOLEAN;
  v_locale_existed_before BOOLEAN;
  v_container_existed_before BOOLEAN;
  v_field_existed_before BOOLEAN;
  v_prev_val JSONB;
  v_existing_type TEXT;
  v_should_populate BOOLEAN;

  v_hu_rows_updated INTEGER := 0;
  v_rs_rows_updated INTEGER := 0;
  v_ec_rows_updated INTEGER := 0;
  v_fields_promoted INTEGER := 0;
BEGIN
  -- Serialize against concurrent Wave 1 execution or rollback
  PERFORM pg_advisory_xact_lock(2026121504);

  -- ---------------------------------------------------------------------------
  -- 1. Transactional Precondition Verification (Strict Country Isolation, Fail-Closed)
  --    Explicit country_code required; NEVER treats NULL/blank country_code as 'RS'.
  -- ---------------------------------------------------------------------------
  SELECT ARRAY_AGG(DISTINCT r.source_id ORDER BY r.source_id)
  INTO v_null_country_target_ids
  FROM public.recommendations r
  WHERE (r.country_code IS NULL OR BTRIM(r.country_code) = '')
    AND (
      r.source_id IN (SELECT jsonb_object_keys(v_hu_payload))
      OR r.source_id IN (SELECT jsonb_object_keys(v_rs_payload))
    );

  IF COALESCE(array_length(v_null_country_target_ids, 1), 0) > 0 THEN
    RAISE EXCEPTION
      'WAVE 1 ABORTED: Target recommendation source_id(s) have NULL or blank country_code (explicit country identification required; NULL is never classified as RS): %',
      v_null_country_target_ids;
  END IF;

  SELECT ARRAY_AGG(k ORDER BY k)
  INTO v_missing_hu_ids
  FROM jsonb_object_keys(v_hu_payload) AS k
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.recommendations r
    WHERE UPPER(BTRIM(r.country_code)) = 'HU'
      AND r.source_id = k
  );

  IF COALESCE(array_length(v_missing_hu_ids, 1), 0) > 0 THEN
    RAISE EXCEPTION
      'WAVE 1 ABORTED: Missing canonical HU recommendations with explicit country_code = ''HU'' in public.recommendations: %',
      v_missing_hu_ids;
  END IF;

  SELECT ARRAY_AGG(k ORDER BY k)
  INTO v_missing_rs_ids
  FROM jsonb_object_keys(v_rs_payload) AS k
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.recommendations r
    WHERE UPPER(BTRIM(r.country_code)) = 'RS'
      AND r.source_id = k
  );

  IF COALESCE(array_length(v_missing_rs_ids, 1), 0) > 0 THEN
    RAISE EXCEPTION
      'WAVE 1 ABORTED: Missing canonical RS pilot stop recommendations with explicit country_code = ''RS'' in public.recommendations: %',
      v_missing_rs_ids;
  END IF;

  SELECT ARRAY_AGG(k ORDER BY k)
  INTO v_missing_ec_ids
  FROM jsonb_object_keys(v_ec_payload) AS k
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.editorial_collections ec
    WHERE UPPER(BTRIM(ec.country_code)) = 'RS'
      AND ec.id = k
  );

  IF COALESCE(array_length(v_missing_ec_ids, 1), 0) > 0 THEN
    RAISE EXCEPTION
      'WAVE 1 ABORTED: Missing RS pilot collections with explicit country_code = ''RS'' in public.editorial_collections: %',
      v_missing_ec_ids;
  END IF;

  SELECT ARRAY_AGG(ec.id ORDER BY ec.id)
  INTO v_published_pilots
  FROM public.editorial_collections ec
  WHERE UPPER(BTRIM(ec.country_code)) = 'RS'
    AND ec.id IN ('EC-006', 'EC-007', 'EC-008')
    AND ec.is_published IS TRUE;

  IF COALESCE(array_length(v_published_pilots, 1), 0) > 0 THEN
    RAISE EXCEPTION
      'WAVE 1 ABORTED: Pilot collections unexpectedly published (expected is_published = FALSE): %',
      v_published_pilots;
  END IF;

  -- ---------------------------------------------------------------------------
  -- 2. HUNGARY — 30 Canonical Recommendations (explicit HU, strict JSONB types,
  --    blank/null/missing-only merge + exact per-field provenance capture)
  -- ---------------------------------------------------------------------------
  FOR v_source_id, v_locales IN
    SELECT key, value FROM jsonb_each(v_hu_payload)
  LOOP
    FOR v_rec IN
      SELECT id, translations
      FROM public.recommendations
      WHERE UPPER(BTRIM(country_code)) = 'HU'
        AND source_id = v_source_id
      FOR UPDATE
    LOOP
      v_row_tr_was_null := (v_rec.translations IS NULL);
      IF NOT v_row_tr_was_null AND jsonb_typeof(v_rec.translations) <> 'object' THEN
        RAISE EXCEPTION
          'WAVE 1 ABORTED: Unexpected JSONB type on public.recommendations.translations (country=HU, source_id=%, id=%, type=%). Expected JSON object or NULL.',
          v_source_id, v_rec.id, jsonb_typeof(v_rec.translations);
      END IF;

      v_orig_tr := COALESCE(v_rec.translations, '{}'::jsonb);
      v_new_tr := v_orig_tr;

      FOR v_lang, v_fields IN
        SELECT key, value FROM jsonb_each(v_locales)
      LOOP
        v_locale_existed_before := (v_orig_tr ? v_lang);
        IF v_locale_existed_before AND jsonb_typeof(v_orig_tr -> v_lang) <> 'object' THEN
          RAISE EXCEPTION
            'WAVE 1 ABORTED: Unexpected JSONB type on public.recommendations.translations->% (country=HU, source_id=%, id=%, type=%). Expected JSON object.',
            v_lang, v_source_id, v_rec.id, jsonb_typeof(v_orig_tr -> v_lang);
        END IF;

        v_orig_lang_obj := CASE
          WHEN v_locale_existed_before THEN v_orig_tr -> v_lang
          ELSE '{}'::jsonb
        END;
        v_lang_obj := v_orig_lang_obj;

        FOR v_field, v_val IN
          SELECT key, value FROM jsonb_each_text(v_fields)
        LOOP
          IF BTRIM(COALESCE(v_val, '')) = '' THEN
            CONTINUE;
          END IF;

          v_field_existed_before := (v_orig_lang_obj ? v_field);
          v_should_populate := FALSE;
          v_prev_val := NULL;

          IF NOT v_field_existed_before THEN
            v_should_populate := TRUE;
          ELSE
            v_existing_type := jsonb_typeof(v_orig_lang_obj -> v_field);
            IF v_existing_type = 'null' THEN
              v_should_populate := TRUE;
              v_prev_val := 'null'::jsonb;
            ELSIF v_existing_type = 'string' THEN
              IF BTRIM(v_orig_lang_obj ->> v_field) = '' THEN
                v_should_populate := TRUE;
                v_prev_val := v_orig_lang_obj -> v_field;
              END IF;
            ELSE
              RAISE EXCEPTION
                'WAVE 1 ABORTED: Unexpected JSONB type on public.recommendations (country=HU, source_id=%, id=%, locale=%, field=%, type=%). Refusing to overwrite populated non-string value.',
                v_source_id, v_rec.id, v_lang, v_field, v_existing_type;
            END IF;
          END IF;

          IF v_should_populate THEN
            v_lang_obj := jsonb_set(v_lang_obj, ARRAY[v_field], to_jsonb(v_val), TRUE);

            INSERT INTO public.translation_backfill_wave1_backup_20261215 (
              target_table,
              target_row_id,
              canonical_identifier,
              country_code,
              locale,
              field_path,
              row_translations_was_null,
              locale_existed_before,
              container_existed_before,
              field_existed_before,
              previous_value,
              promoted_value
            ) VALUES (
              'recommendations',
              v_rec.id::text,
              v_source_id,
              'HU',
              v_lang,
              v_field,
              v_row_tr_was_null,
              v_locale_existed_before,
              v_locale_existed_before,
              v_field_existed_before,
              v_prev_val,
              v_val
            )
            ON CONFLICT (target_table, target_row_id, locale, field_path) DO NOTHING;

            v_fields_promoted := v_fields_promoted + 1;
          END IF;
        END LOOP;

        IF v_lang_obj IS DISTINCT FROM v_orig_lang_obj THEN
          v_new_tr := jsonb_set(v_new_tr, ARRAY[v_lang], v_lang_obj, TRUE);
        END IF;
      END LOOP;

      IF v_new_tr IS DISTINCT FROM v_orig_tr THEN
        UPDATE public.recommendations
        SET translations = v_new_tr
        WHERE id = v_rec.id
          AND UPPER(BTRIM(country_code)) = 'HU';
        v_hu_rows_updated := v_hu_rows_updated + 1;
      END IF;
    END LOOP;
  END LOOP;

  -- ---------------------------------------------------------------------------
  -- 3. SERBIA — 16 Pilot Stops (explicit RS, strict JSONB types, blank/null/missing-only;
  --    116/132 sr & zh placeholders excluded + exact per-field provenance capture)
  -- ---------------------------------------------------------------------------
  FOR v_source_id, v_locales IN
    SELECT key, value FROM jsonb_each(v_rs_payload)
  LOOP
    FOR v_rec IN
      SELECT id, translations
      FROM public.recommendations
      WHERE UPPER(BTRIM(country_code)) = 'RS'
        AND source_id = v_source_id
      FOR UPDATE
    LOOP
      v_row_tr_was_null := (v_rec.translations IS NULL);
      IF NOT v_row_tr_was_null AND jsonb_typeof(v_rec.translations) <> 'object' THEN
        RAISE EXCEPTION
          'WAVE 1 ABORTED: Unexpected JSONB type on public.recommendations.translations (country=RS, source_id=%, id=%, type=%). Expected JSON object or NULL.',
          v_source_id, v_rec.id, jsonb_typeof(v_rec.translations);
      END IF;

      v_orig_tr := COALESCE(v_rec.translations, '{}'::jsonb);
      v_new_tr := v_orig_tr;

      FOR v_lang, v_fields IN
        SELECT key, value FROM jsonb_each(v_locales)
      LOOP
        v_locale_existed_before := (v_orig_tr ? v_lang);
        IF v_locale_existed_before AND jsonb_typeof(v_orig_tr -> v_lang) <> 'object' THEN
          RAISE EXCEPTION
            'WAVE 1 ABORTED: Unexpected JSONB type on public.recommendations.translations->% (country=RS, source_id=%, id=%, type=%). Expected JSON object.',
            v_lang, v_source_id, v_rec.id, jsonb_typeof(v_orig_tr -> v_lang);
        END IF;

        v_orig_lang_obj := CASE
          WHEN v_locale_existed_before THEN v_orig_tr -> v_lang
          ELSE '{}'::jsonb
        END;
        v_lang_obj := v_orig_lang_obj;

        FOR v_field, v_val IN
          SELECT key, value FROM jsonb_each_text(v_fields)
        LOOP
          IF BTRIM(COALESCE(v_val, '')) = '' THEN
            CONTINUE;
          END IF;

          v_field_existed_before := (v_orig_lang_obj ? v_field);
          v_should_populate := FALSE;
          v_prev_val := NULL;

          IF NOT v_field_existed_before THEN
            v_should_populate := TRUE;
          ELSE
            v_existing_type := jsonb_typeof(v_orig_lang_obj -> v_field);
            IF v_existing_type = 'null' THEN
              v_should_populate := TRUE;
              v_prev_val := 'null'::jsonb;
            ELSIF v_existing_type = 'string' THEN
              IF BTRIM(v_orig_lang_obj ->> v_field) = '' THEN
                v_should_populate := TRUE;
                v_prev_val := v_orig_lang_obj -> v_field;
              END IF;
            ELSE
              RAISE EXCEPTION
                'WAVE 1 ABORTED: Unexpected JSONB type on public.recommendations (country=RS, source_id=%, id=%, locale=%, field=%, type=%). Refusing to overwrite populated non-string value.',
                v_source_id, v_rec.id, v_lang, v_field, v_existing_type;
            END IF;
          END IF;

          IF v_should_populate THEN
            v_lang_obj := jsonb_set(v_lang_obj, ARRAY[v_field], to_jsonb(v_val), TRUE);

            INSERT INTO public.translation_backfill_wave1_backup_20261215 (
              target_table,
              target_row_id,
              canonical_identifier,
              country_code,
              locale,
              field_path,
              row_translations_was_null,
              locale_existed_before,
              container_existed_before,
              field_existed_before,
              previous_value,
              promoted_value
            ) VALUES (
              'recommendations',
              v_rec.id::text,
              v_source_id,
              'RS',
              v_lang,
              v_field,
              v_row_tr_was_null,
              v_locale_existed_before,
              v_locale_existed_before,
              v_field_existed_before,
              v_prev_val,
              v_val
            )
            ON CONFLICT (target_table, target_row_id, locale, field_path) DO NOTHING;

            v_fields_promoted := v_fields_promoted + 1;
          END IF;
        END LOOP;

        IF v_lang_obj IS DISTINCT FROM v_orig_lang_obj THEN
          v_new_tr := jsonb_set(v_new_tr, ARRAY[v_lang], v_lang_obj, TRUE);
        END IF;
      END LOOP;

      IF v_new_tr IS DISTINCT FROM v_orig_tr THEN
        UPDATE public.recommendations
        SET translations = v_new_tr
        WHERE id = v_rec.id
          AND UPPER(BTRIM(country_code)) = 'RS';
        v_rs_rows_updated := v_rs_rows_updated + 1;
      END IF;
    END LOOP;
  END LOOP;

  -- ---------------------------------------------------------------------------
  -- 4. EDITORIAL COLLECTIONS — EC-006, EC-007, EC-008 (explicit RS, is_published = FALSE)
  --    Populates ONLY missing/JSON-null/blank visitorTakeaway (hu/de/es/ru/zh) and
  --    journeyRationale stop keys (sr/hu/de/es/ru/zh). Preserves is_published = FALSE.
  -- ---------------------------------------------------------------------------
  FOR v_col_id, v_locales IN
    SELECT key, value FROM jsonb_each(v_ec_payload)
  LOOP
    FOR v_col IN
      SELECT id, translations
      FROM public.editorial_collections
      WHERE id = v_col_id
        AND UPPER(BTRIM(country_code)) = 'RS'
        AND is_published = FALSE
      FOR UPDATE
    LOOP
      v_row_tr_was_null := (v_col.translations IS NULL);
      IF NOT v_row_tr_was_null AND jsonb_typeof(v_col.translations) <> 'object' THEN
        RAISE EXCEPTION
          'WAVE 1 ABORTED: Unexpected JSONB type on public.editorial_collections.translations (id=%, type=%). Expected JSON object.',
          v_col.id, jsonb_typeof(v_col.translations);
      END IF;

      v_orig_tr := COALESCE(v_col.translations, '{}'::jsonb);
      v_new_tr := v_orig_tr;

      FOR v_lang, v_patch IN
        SELECT key, value FROM jsonb_each(v_locales)
      LOOP
        v_locale_existed_before := (v_orig_tr ? v_lang);
        IF v_locale_existed_before AND jsonb_typeof(v_orig_tr -> v_lang) <> 'object' THEN
          RAISE EXCEPTION
            'WAVE 1 ABORTED: Unexpected JSONB type on public.editorial_collections.translations->% (id=%, type=%). Expected JSON object.',
            v_lang, v_col.id, jsonb_typeof(v_orig_tr -> v_lang);
        END IF;

        v_orig_lang_obj := CASE
          WHEN v_locale_existed_before THEN v_orig_tr -> v_lang
          ELSE '{}'::jsonb
        END;
        v_lang_obj := v_orig_lang_obj;

        -- 4a. visitorTakeaway (Editorial Note) — blank/null/missing-only + strict JSONB type check
        IF v_patch ? 'visitorTakeaway' THEN
          v_val := v_patch ->> 'visitorTakeaway';
          IF BTRIM(COALESCE(v_val, '')) <> '' THEN
            v_field_existed_before := (v_orig_lang_obj ? 'visitorTakeaway');
            v_should_populate := FALSE;
            v_prev_val := NULL;

            IF NOT v_field_existed_before THEN
              v_should_populate := TRUE;
            ELSE
              v_existing_type := jsonb_typeof(v_orig_lang_obj -> 'visitorTakeaway');
              IF v_existing_type = 'null' THEN
                v_should_populate := TRUE;
                v_prev_val := 'null'::jsonb;
              ELSIF v_existing_type = 'string' THEN
                IF BTRIM(v_orig_lang_obj ->> 'visitorTakeaway') = '' THEN
                  v_should_populate := TRUE;
                  v_prev_val := v_orig_lang_obj -> 'visitorTakeaway';
                END IF;
              ELSE
                RAISE EXCEPTION
                  'WAVE 1 ABORTED: Unexpected JSONB type on public.editorial_collections (id=%, locale=%, field=visitorTakeaway, type=%). Refusing to overwrite populated non-string value.',
                  v_col.id, v_lang, v_existing_type;
              END IF;
            END IF;

            IF v_should_populate THEN
              v_lang_obj := jsonb_set(v_lang_obj, ARRAY['visitorTakeaway'], to_jsonb(v_val), TRUE);

              INSERT INTO public.translation_backfill_wave1_backup_20261215 (
                target_table,
                target_row_id,
                canonical_identifier,
                country_code,
                locale,
                field_path,
                row_translations_was_null,
                locale_existed_before,
                container_existed_before,
                field_existed_before,
                previous_value,
                promoted_value
              ) VALUES (
                'editorial_collections',
                v_col.id,
                v_col.id,
                'RS',
                v_lang,
                'visitorTakeaway',
                v_row_tr_was_null,
                v_locale_existed_before,
                v_locale_existed_before,
                v_field_existed_before,
                v_prev_val,
                v_val
              )
              ON CONFLICT (target_table, target_row_id, locale, field_path) DO NOTHING;

              v_fields_promoted := v_fields_promoted + 1;
            END IF;
          END IF;
        END IF;

        -- 4b. journeyRationale (Per-stop notes) — per-stop blank/null/missing-only + strict JSONB type check
        IF v_patch ? 'journeyRationale'
           AND jsonb_typeof(v_patch -> 'journeyRationale') = 'object' THEN
          v_container_existed_before := (v_orig_lang_obj ? 'journeyRationale');
          IF v_container_existed_before
             AND jsonb_typeof(v_orig_lang_obj -> 'journeyRationale') <> 'object' THEN
            RAISE EXCEPTION
              'WAVE 1 ABORTED: Unexpected JSONB type on public.editorial_collections (id=%, locale=%, field=journeyRationale, type=%). Expected JSON object.',
              v_col.id, v_lang, jsonb_typeof(v_orig_lang_obj -> 'journeyRationale');
          END IF;

          v_orig_jr_obj := CASE
            WHEN v_container_existed_before THEN v_orig_lang_obj -> 'journeyRationale'
            ELSE '{}'::jsonb
          END;
          v_jr_obj := v_orig_jr_obj;

          FOR v_stop_id, v_stop_note IN
            SELECT key, value FROM jsonb_each_text(v_patch -> 'journeyRationale')
          LOOP
            IF BTRIM(COALESCE(v_stop_note, '')) = '' THEN
              CONTINUE;
            END IF;

            v_field_existed_before := (v_orig_jr_obj ? v_stop_id);
            v_should_populate := FALSE;
            v_prev_val := NULL;

            IF NOT v_field_existed_before THEN
              v_should_populate := TRUE;
            ELSE
              v_existing_type := jsonb_typeof(v_orig_jr_obj -> v_stop_id);
              IF v_existing_type = 'null' THEN
                v_should_populate := TRUE;
                v_prev_val := 'null'::jsonb;
              ELSIF v_existing_type = 'string' THEN
                IF BTRIM(v_orig_jr_obj ->> v_stop_id) = '' THEN
                  v_should_populate := TRUE;
                  v_prev_val := v_orig_jr_obj -> v_stop_id;
                END IF;
              ELSE
                RAISE EXCEPTION
                  'WAVE 1 ABORTED: Unexpected JSONB type on public.editorial_collections (id=%, locale=%, field=journeyRationale.%, type=%). Refusing to overwrite populated non-string value.',
                  v_col.id, v_lang, v_stop_id, v_existing_type;
              END IF;
            END IF;

            IF v_should_populate THEN
              v_jr_obj := jsonb_set(v_jr_obj, ARRAY[v_stop_id], to_jsonb(v_stop_note), TRUE);

              INSERT INTO public.translation_backfill_wave1_backup_20261215 (
                target_table,
                target_row_id,
                canonical_identifier,
                country_code,
                locale,
                field_path,
                row_translations_was_null,
                locale_existed_before,
                container_existed_before,
                field_existed_before,
                previous_value,
                promoted_value
              ) VALUES (
                'editorial_collections',
                v_col.id,
                v_col.id,
                'RS',
                v_lang,
                'journeyRationale.' || v_stop_id,
                v_row_tr_was_null,
                v_locale_existed_before,
                v_container_existed_before,
                v_field_existed_before,
                v_prev_val,
                v_stop_note
              )
              ON CONFLICT (target_table, target_row_id, locale, field_path) DO NOTHING;

              v_fields_promoted := v_fields_promoted + 1;
            END IF;
          END LOOP;

          IF v_jr_obj IS DISTINCT FROM v_orig_jr_obj THEN
            v_lang_obj := jsonb_set(v_lang_obj, ARRAY['journeyRationale'], v_jr_obj, TRUE);
          END IF;
        END IF;

        IF v_lang_obj IS DISTINCT FROM v_orig_lang_obj THEN
          v_new_tr := jsonb_set(v_new_tr, ARRAY[v_lang], v_lang_obj, TRUE);
        END IF;
      END LOOP;

      IF v_new_tr IS DISTINCT FROM v_orig_tr THEN
        UPDATE public.editorial_collections
        SET translations = v_new_tr
        WHERE id = v_col.id
          AND UPPER(BTRIM(country_code)) = 'RS'
          AND is_published = FALSE;
        v_ec_rows_updated := v_ec_rows_updated + 1;
      END IF;
    END LOOP;
  END LOOP;

  RAISE NOTICE
    'IDEMO Wave 1 SSOT promotion complete: hu_rows_updated=%, rs_rows_updated=%, ec_rows_updated=%, fields_promoted=%',
    v_hu_rows_updated, v_rs_rows_updated, v_ec_rows_updated, v_fields_promoted;
END;
$wave1_forward$;

COMMIT;
