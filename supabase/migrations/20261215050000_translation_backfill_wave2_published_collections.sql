-- =============================================================================
-- IDEMO — TRANSLATION BACKFILL WAVE 2: PUBLISHED EDITORIAL COLLECTIONS -> SSOT
-- Migration: 20261215050000_translation_backfill_wave2_published_collections.sql
--
-- STATUS: PREPARED FOR CREATOR REVIEW (GATE 2 / GATE 3 REPOSITORY ARTIFACT)
--         DO NOT EXECUTE WITHOUT EXPLICIT GATE 5 DEPLOYMENT AUTHORISATION.
--
-- Governance Compliance:
--   - Governance Framework v1.0 (APPROVED, 23 July 2026)
--   - Principle 26 (Core Engine Architecture Freeze — data promotion only)
--   - Principle 30 (Published state preserved — EC-001..EC-005 remain TRUE;
--                   EC-006..EC-008 untouched and remain FALSE)
--   - Principle 36 (Supabase Single Source of Truth)
--   - Principle 40 (Human-Only Media Change Authority — zero media mutations)
--
-- Scope (Wave 2 Strictly Limited to EC-001 through EC-005, explicit RS, is_published = TRUE):
--   1. visitorTakeaway — DE, ES, HU, RU, ZH across 5 published collections (25 fields;
--      existing EN and SR visitorTakeaway preserved untouched).
--   2. journeyRationale — SR, DE, ES, HU, RU, ZH across all 22 stops
--      (EC-001: 5, EC-002: 3, EC-003: 4, EC-004: 6, EC-005: 4 -> 22 × 6 = 132 fields;
--      existing EN journeyRationale preserved untouched).
--   Total Wave 2 Target: 5 rows, 157 JSONB fields (25 + 132).
--
-- Mandatory Safeguards (Reusing Validated Wave 1 Methodology):
--   - Atomic transaction (BEGIN ... COMMIT) serialized with pg_advisory_xact_lock.
--   - Strict explicit country isolation: requires UPPER(BTRIM(country_code)) = 'RS'
--     and is_published = TRUE on EC-001..EC-005 (aborts if any NULL/blank country_code,
--     any missing collection, any unexpected publication state, or any stop-ID drift).
--   - Strict JSONB type safety: populates ONLY missing keys, JSON null, or blank
--     whitespace strings; ABORTS immediately on any unexpected populated non-string
--     value or unexpected non-object container (translations / locale / journeyRationale).
--   - Field-Level Rollback Provenance: records ONLY fields actually modified by Wave 2
--     in private, RLS-locked, service_role-only public.translation_backfill_wave2_backup_20261215.
--     Pre-existing identical translations produce ZERO provenance rows and are never
--     touched on rollback.
--   - Zero changes to EC-006..EC-008, imagery, recommendation_ids ordering, publication
--     states, or any unrelated JSONB keys.
--   - Idempotent: re-running executes 0 UPDATEs and 0 backup INSERTs when already promoted.
--   - Companion Read-Only Pre-Check:
--       supabase/tests/20261215050000_translation_backfill_wave2_precheck.sql
--   - Paired Provenance-Based Rollback:
--       supabase/migrations/rollbacks/20261215050000_translation_backfill_wave2_published_collections_rollback.sql
--   - Companion Read-Only Post-Verification:
--       supabase/tests/20261215050000_translation_backfill_wave2_verify.sql
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 0. Private Service-Role-Only Provenance Backup Table
--    Reuses approved Wave 1 / RPE private backup convention.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.translation_backfill_wave2_backup_20261215 (
  target_table TEXT NOT NULL CHECK (target_table = 'editorial_collections'),
  target_row_id TEXT NOT NULL CHECK (target_row_id IN ('EC-001', 'EC-002', 'EC-003', 'EC-004', 'EC-005')),
  canonical_identifier TEXT NOT NULL,
  country_code VARCHAR(2) NOT NULL CHECK (country_code = 'RS'),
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
  CONSTRAINT chk_wave2_backup_prev_value_consistency CHECK (
    (field_existed_before = FALSE AND previous_value IS NULL)
    OR (field_existed_before = TRUE AND previous_value IS NOT NULL)
  )
);

ALTER TABLE public.translation_backfill_wave2_backup_20261215 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.translation_backfill_wave2_backup_20261215 FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.translation_backfill_wave2_backup_20261215 TO service_role;

COMMENT ON TABLE public.translation_backfill_wave2_backup_20261215 IS
  'Private service_role-only rollback provenance snapshot for Wave 2 migration 20261215050000 (EC-001..EC-005). Records only fields actually modified by Wave 2 and their exact prior state. Dropped automatically on clean rollback when zero post-migration edits remain.';

DO $wave2_forward$
DECLARE
  v_ec_wave2_payload CONSTANT JSONB := $ec_wave2_payload$
{
  "EC-001": {
    "sr": {
      "journeyRationale": {
        "130": "Ključni institucionalni arhiv i modernistički upravni kompleks koji čuva svedočanstva o državnim posetama i diplomatskim skupovima dvadesetog veka.",
        "65": "Savremeni izraz beogradske kongresne arhitekture i duge tradicije međunarodnih foruma.",
        "64": "Monumentalna državna arhitektura sa širokim pogledom na geopolitički pejzaž Beograda.",
        "7": "Svetska arhivska baština upisana na UNESCO listu, koja svedoči o međunarodnoj naučnoj diplomatiji Srbije.",
        "PKG-024": "Kraljevsko banjsko utočište pod pokroviteljstvom srpskih dinastija devetnaestog veka i istorijsko diplomatsko odmaralište sa prelaza vekova."
      }
    },
    "de": {
      "visitorTakeaway": "Diese kuratierte Auswahl vermittelt ein differenziertes Bild davon, wie Belgrad im Kalten Krieg als neutraler diplomatischer Knotenpunkt wirkte. Sie macht sichtbar, wie Staatskunst, modernistische Architektur und Städtebau eine einzigartige Bühne für die internationale Diplomatie des 20. Jahrhunderts schufen.",
      "journeyRationale": {
        "130": "Bedeutendes institutionelles Archiv und modernistischer Verwaltungskomplex zur Dokumentation von Staatsbesuchen und diplomatischen Versammlungen des 20. Jahrhunderts.",
        "65": "Zeitgenössische Weiterentwicklung der Belgrader Kongressarchitektur und ihrer internationalen Forumstradition.",
        "64": "Monumentale Staatsarchitektur mit weitem Blick über die geopolitische Stadtlandschaft Belgrads.",
        "7": "Von der UNESCO anerkanntes globales Archivkulturerbe, das Serbiens internationale Wissenschaftsdiplomatie dokumentiert.",
        "PKG-024": "Königlicher Kurort der serbischen Dynastien des 19. Jahrhunderts und historischer Rückzugsort der Diplomatie der Jahrhundertwende."
      }
    },
    "es": {
      "visitorTakeaway": "Quienes recorren esta colección obtienen una visión matizada del papel de Belgrado como encrucijada diplomática neutral durante la Guerra Fría. El itinerario muestra cómo la diplomacia, la arquitectura modernista y el urbanismo dieron forma a un escenario singular para las relaciones internacionales del siglo XX.",
      "journeyRationale": {
        "130": "Archivo institucional de referencia y complejo administrativo modernista que documenta visitas de Estado y cumbres diplomáticas del siglo XX.",
        "65": "Evolución contemporánea de la arquitectura de congresos de Belgrado y su tradición como foro internacional.",
        "64": "Arquitectura estatal monumental con una vista panorámica del paisaje geopolítico de Belgrado.",
        "7": "Legado archivístico mundial reconocido por la UNESCO que ilustra la diplomacia científica internacional de Serbia.",
        "PKG-024": "Refugio termal real frecuentado por las dinastías serbias del siglo XIX e histórico enclave diplomático de descanso de fin de siglo."
      }
    },
    "hu": {
      "visitorTakeaway": "Ez a válogatás árnyalt képet ad arról, hogyan töltött be Belgrád semleges diplomáciai csomópontszerepet a hidegháború évtizedeiben. Megmutatja, miként formált az államvezetés, a modernista építészet és a városrendezés egyedülálló tereket a huszadik századi nemzetközi diplomácia számára.",
      "journeyRationale": {
        "130": "Kiemelt intézményi archívum és modernista közigazgatási épületegyüttes, amely a 20. századi állami látogatásokat és diplomáciai találkozókat őrzi.",
        "65": "Belgrád nemzetközi konferenciaépítészetének és globális fórumhagyományának kortárs továbbélése.",
        "64": "Monumentális állami épületegyüttes, amely széles rálátást nyit Belgrád geopolitikai városképére.",
        "7": "Az UNESCO által is elismert világjelentőségű archívumi örökség, amely Szerbia nemzetközi tudományos diplomáciáját mutatja be.",
        "PKG-024": "A 19. századi szerb uralkodóházak által pártfogolt királyi gyógyhely és a századforduló történelmi diplomáciai pihenőhelye."
      }
    },
    "ru": {
      "visitorTakeaway": "Эта подборка даёт глубокое представление о том, как Белград стал нейтральным дипломатическим перекрёстком эпохи холодной войны. Маршрут раскрывает, как государственная дипломатия, архитектура модернизма и градостроительство создали неповторимую пространственную сцену международной политики XX века.",
      "journeyRationale": {
        "130": "Ключевой институциональный архив и модернистский административный комплекс, хранящий свидетельства государственных визитов и дипломатических форумов XX века.",
        "65": "Современное развитие белградской архитектуры международных конгрессов и традиции глобальных форумов.",
        "64": "Монументальная государственная архитектура с панорамным видом на геополитический ландшафт Белграда.",
        "7": "Архивное наследие мирового значения под защитой ЮНЕСКО, отражающее международную научную дипломатию Сербии.",
        "PKG-024": "Королевский курорт под покровительством сербских династий XIX века и историческое дипломатическое место отдыха рубежа веков."
      }
    },
    "zh": {
      "visitorTakeaway": "走过这组精选地标，旅人将细致体悟贝尔格莱德在冷战时期作为中立外交交汇点的独特地位。旅程清晰呈现了国家外交、现代主义建筑与城市规划如何融为一体，构筑出二十世纪国际外交独一无二的空间画卷。",
      "journeyRationale": {
        "130": "记录二十世纪国事访问与外交峰会的核心机构档案馆与现代主义行政建筑群。",
        "65": "贝尔格莱德国际会议建筑与全球论坛传统的当代延续。",
        "64": "气势恢宏的国家标志性建筑，可俯瞰贝尔格莱德的地缘政治城市格局。",
        "7": "入选联合国教科文组织名录的全球档案遗产，见证塞尔维亚的国际科学外交。",
        "PKG-024": "十九世纪塞尔维亚王室钟爱的温泉疗养胜地，也是世纪之交极具历史底蕴的外交休养所。"
      }
    }
  },
  "EC-002": {
    "sr": {
      "journeyRationale": {
        "130": "Čuva arhive državnih poklona, protokolarnu građu i upravne prostore prvog Beogradskog samita iz 1961. godine.",
        "68": "Međunarodni pozorišni festival osnovan 1967. godine kao neposredan kulturni izraz međukulturnog dijaloga Pokreta nesvrstanih.",
        "7": "Svetski arhivski centar posvećen transnacionalnoj naučnoj baštini i međunarodnoj razmeni."
      }
    },
    "de": {
      "visitorTakeaway": "Diese Auswahl erschließt Belgrads historische Bedeutung als Gründungsort der Bewegung der Blockfreien Staaten und zeigt, wie die Initiativen der Nachkriegszeit bis heute prägende öffentliche Räume und Kulturinstitutionen hervorgebracht haben.",
      "journeyRationale": {
        "130": "Bewahrt Staatsgeschenk-Archive, Protokollbestände und Verwaltungsräume des ersten Belgrader Gipfels von 1961.",
        "68": "1967 gegründetes internationales Theaterfestival als unmittelbare kulturelle Fortführung des interkulturellen Dialogs der Blockfreien.",
        "7": "Weltweit anerkanntes Archivzentrum für transnationales Wissenschaftserbe und internationalen Austausch."
      }
    },
    "es": {
      "visitorTakeaway": "Al recorrer esta colección, el visitante comprende el papel histórico de Belgrado como cuna del Movimiento de Países No Alineados y descubre cómo las iniciativas de mediados del siglo XX moldearon espacios públicos e instituciones culturales que siguen vivos hoy.",
      "journeyRationale": {
        "130": "Conserva archivos de obsequios de Estado, documentación de protocolo y espacios administrativos de la cumbre fundacional de Belgrado de 1961.",
        "68": "Festival internacional de teatro fundado en 1967 como proyección cultural directa del diálogo intercultural de los países no alineados.",
        "7": "Centro archivístico de alcance mundial dedicado al patrimonio científico transnacional y al intercambio internacional."
      }
    },
    "hu": {
      "visitorTakeaway": "A válogatás végigjárásával kirajzolódik Belgrád történelmi szerepe az El Nem Kötelezett Mozgalom szülőhelyeként, valamint az, miként formálták a 20. század közepi kezdeményezések a város máig meghatározó köztereit és kulturális intézményeit.",
      "journeyRationale": {
        "130": "Az 1961-es első belgrádi csúcstalálkozó állami ajándékgyűjteményeit, protokollanyagait és hivatali tereit őrzi.",
        "68": "1967-ben alapított nemzetközi színházi fesztivál, amely az el nem kötelezett kultúrák közötti párbeszéd közvetlen kulturális folytatásaként született.",
        "7": "Nemzetközi jelentőségű archívumi központ, amely a határokon átívelő tudományos örökséget és együttműködést ápolja."
      }
    },
    "ru": {
      "visitorTakeaway": "Знакомство с этой подборкой позволяет оценить историческую роль Белграда как колыбели Движения неприсоединения и увидеть, как инициативы середины XX века сформировали устойчивые общественные пространства и культурные институции города.",
      "journeyRationale": {
        "130": "Хранит архивы государственных даров, протокольные материалы и административные пространства первого Белградского саммита 1961 года.",
        "68": "Международный театральный фестиваль, основанный в 1967 году как прямое культурное продолжение межкультурного диалога неприсоединившихся стран.",
        "7": "Архивный центр мирового значения, посвящённый транснациональному научному наследию и международному обмену."
      }
    },
    "zh": {
      "visitorTakeaway": "体验完这组精选行程，旅人将深刻体会贝尔格莱德作为不结盟运动诞生地的历史地位，以及二十世纪中叶的国际倡议如何塑造出延续至今的城市公共空间与文化机构。",
      "journeyRationale": {
        "130": "珍藏1961年首届贝尔格莱德峰会的国礼档案、礼宾史料与历史行政空间。",
        "68": "创办于1967年的国际戏剧节，是不结盟运动跨文化对话在艺术领域的直接延续。",
        "7": "致敬跨国科学遗产与国际交流的全球性档案中心。"
      }
    }
  },
  "EC-003": {
    "sr": {
      "journeyRationale": {
        "54": "Jedan od najvećih pravoslavnih hramova na svetu, čiju unutrašnjost krasi 15.000 kvadratnih metara zlatnog mozaika u srpsko-vizantijskom stilu.",
        "124": "Remek-delo secesijske sakralne arhitekture, prepoznatljivo po ručno oslikanoj Žolnai keramici i raskošnim vitražima.",
        "123": "Vekovima stara osmanska sakralna arhitektura koja obuhvata Altun-alem džamiju i kameno graditeljstvo tradicionalnog hamama.",
        "2": "Utvrđena pravoslavna manastirska celina iz 15. veka koja čuva srednjovekovnu umetnost Resavske prepisivačke škole."
      }
    },
    "de": {
      "visitorTakeaway": "Reisende gewinnen mit dieser Auswahl ein fundiertes Verständnis für das interreligiöse Erbe Serbiens und erleben, wie orthodoxe, islamische und jüdische Gemeinschaften eigenständige und zugleich eng verflochtene architektonische Traditionen geprägt haben.",
      "journeyRationale": {
        "54": "Eines der größten orthodoxen Gotteshäuser der Welt mit 15.000 Quadratmetern serbisch-byzantinischer Goldmosaiken.",
        "124": "Meisterwerk sakraler Jugendstilarchitektur mit handbemalten Zsolnay-Keramikfliesen und kunstvollen Glasfenstern.",
        "123": "Jahrhundertealte osmanische Sakralbaukunst mit der Altun-Alem-Moschee und traditionellem Hammam-Steinmauerwerk.",
        "2": "Befestigte orthodoxe Klosteranlage aus dem 15. Jahrhundert, die das mittelalterliche Erbe der Schreibschule von Resava bewahrt."
      }
    },
    "es": {
      "visitorTakeaway": "Quienes exploran esta selección adquieren una comprensión profunda del patrimonio interreligioso de Serbia y descubren cómo las comunidades ortodoxa, islámica y judía forjaron legados arquitectónicos propios y profundamente entrelazados.",
      "journeyRationale": {
        "54": "Uno de los mayores templos ortodoxos del mundo, con 15.000 metros cuadrados de mosaicos dorados de tradición serbo-bizantina.",
        "124": "Obra maestra de la arquitectura sacra modernista, adornada con cerámica Zsolnay pintada a mano y vidrieras artísticas.",
        "123": "Arquitectura sacra otomana centenaria que reúne la mezquita Altun-Alem y la cantería tradicional de hammam.",
        "2": "Ciudadela monástica ortodoxa fortificada del siglo XV que preserva el arte medieval del escritorio de Resava."
      }
    },
    "hu": {
      "visitorTakeaway": "Ez a válogatás mélyebb betekintést nyújt Szerbia többfelekezetű örökségébe, megmutatva, hogyan formáltak az ortodox, iszlám és zsidó közösségek egyszerre önálló és egymással összefonódó építészeti hagyományokat.",
      "journeyRationale": {
        "54": "A világ egyik legnagyobb ortodox temploma, amelyet 15 000 négyzetméternyi szerb-bizánci aranymozaik díszít.",
        "124": "A szecessziós szakrális építészet remekműve, kézzel festett Zsolnay-kerámiával és ólomüveg ablakokkal.",
        "123": "Évszázados oszmán szakrális építészet az Altun-Alem mecsettel és a hagyományos hamam kőfaragásaival.",
        "2": "15. századi erődített ortodox kolostoregyüttes, amely a középkori resavai másolóműhely művészetét őrzi."
      }
    },
    "ru": {
      "visitorTakeaway": "Эта подборка дарит глубокое понимание межконфессионального наследия Сербии, раскрывая, как православная, исламская и иудейская общины создали самобытные и при этом тесно переплетённые архитектурные традиции.",
      "journeyRationale": {
        "54": "Один из крупнейших православных храмов мира, украшенный 15 000 квадратных метров золотой мозаики в сербско-византийском стиле.",
        "124": "Шедевр сакральной архитектуры модерна с расписной керамикой Жолнаи и изысканными витражами.",
        "123": "Многовековое османское сакральное зодчество, включающее мечеть Алтун-Алем и традиционную каменную кладку хамама.",
        "2": "Укреплённая православная монастырская цитадель XV века, хранящая средневековое искусство Ресавской книжной школы."
      }
    },
    "zh": {
      "visitorTakeaway": "沿着这组精选路线前行，旅人将真切体会塞尔维亚深厚的多元信仰底蕴，见证东正教、伊斯兰教与犹太教社群如何在历史长河中共同塑造出各具风骨又彼此交织的建筑遗产。",
      "journeyRationale": {
        "54": "世界规模最宏大的东正教大教堂之一，内部覆盖一万五千平方米塞尔维亚—拜占庭风格金色马赛克壁画。",
        "124": "新艺术运动宗教建筑杰作，以手工彩绘乔尔瑙伊瓷砖与彩色玻璃窗闻名。",
        "123": "跨越数世纪的奥斯曼宗教建筑遗存，涵盖阿尔通-阿莱姆清真寺与传统土耳其浴场石砌工艺。",
        "2": "十五世纪堡垒式东正教修道院建筑群，珍藏中世纪雷萨瓦抄经室艺术传统。"
      }
    }
  },
  "EC-004": {
    "sr": {
      "journeyRationale": {
        "17": "Prestonica rimske provincije Gornje Mezije sa očuvanim legionarskim kastrumom, amfiteatrom, rimskim termama i oslikanim grobnicama.",
        "16": "Carski kompleks imperatora Galerija pod zaštitom UNESCO-a, čuven po monumentalnim utvrđenim kulama i podnim mozaicima svetskog značaja.",
        "49": "Prigradsko carsko imanje Konstantina Velikog u antičkom Naisu, sa više od 1.000 m² očuvanih rimskih mozaika.",
        "45": "Osmanski bedemi podignuti na temeljima antičkog rimskog Naisa u rodnom gradu Konstantina Velikog.",
        "PKG-007": "Carski kompleks imperatora Galerija pod zaštitom UNESCO-a sa monumentalnim kulama i podnim mozaicima, u spoju sa kamenim negotinskim vinskim podrumima.",
        "PKG-016": "Rodno mesto Konstantina Velikog koje spaja više od 1.000 m² očuvanih rimskih mozaika, osmanske bedeme tvrđave i Ćele-kulu."
      }
    },
    "de": {
      "visitorTakeaway": "Diese kaiserliche Auswahl macht Serbiens zentrale Rolle in der Spätantike greifbar und zeigt, wie sich einstige Grenzprovinzen des Römischen Reiches zu prächtigen Zentren von Macht, Recht und Kunst entwickelten.",
      "journeyRationale": {
        "17": "Hauptstadt von Moesia Superior mit erhaltenem Legionslager, Amphitheater, römischen Thermen und ausgemalten Grabgewölben.",
        "16": "UNESCO-geschützter Kaiserpalast des Galerius mit monumentalen Wehrtürmen und Bodenmosaiken von Weltrang.",
        "49": "Vorstädtisches Kaisergut Konstantins des Großen im antiken Naissus mit mehr als 1.000 m² erhaltenen römischen Mosaiken.",
        "45": "Osmanische Festungswälle über den antiken Fundamenten von Naissus im Geburtsort Konstantins des Großen.",
        "PKG-007": "UNESCO-geschützter Kaiserpalast des Galerius mit monumentalen Wehrtürmen und Bodenmosaiken von Weltrang, ergänzt um die historischen Steinkeller von Negotin.",
        "PKG-016": "Geburtsort Konstantins des Großen mit über 1.000 m² erhaltenen römischen Mosaiken, osmanischen Festungsmauern und dem Schädelturm Ćele Kula."
      }
    },
    "es": {
      "visitorTakeaway": "Recorrer esta selección imperial revela el papel decisivo de Serbia en el Bajo Imperio romano y muestra cómo las provincias fronterizas se convirtieron en grandes centros arquitectónicos de poder, derecho y arte.",
      "journeyRationale": {
        "17": "Capital de Moesia Superior con campamento legionario, anfiteatro, termas romanas y cámaras funerarias pintadas.",
        "16": "Complejo palaciego imperial de Galerio, Patrimonio de la UNESCO, célebre por sus monumentales torres defensivas y sus mosaicos de primer orden.",
        "49": "Residencia imperial suburbana de Constantino el Grande en la antigua Naissus, con más de 1.000 m² de mosaicos romanos conservados.",
        "45": "Murallas otomanas alzadas sobre los cimientos de la antigua Naissus romana, cuna de Constantino el Grande.",
        "PKG-007": "Complejo palaciego imperial de Galerio, Patrimonio de la UNESCO, con monumentales torres defensivas y mosaicos excepcionales, junto a las bodegas de piedra de Negotin.",
        "PKG-016": "Ciudad natal de Constantino el Grande, con más de 1.000 m² de mosaicos romanos conservados, murallas otomanas y la histórica Ćele Kula."
      }
    },
    "hu": {
      "visitorTakeaway": "Ez a császári válogatás feltárja Szerbia meghatározó szerepét a késő Római Birodalomban, és megmutatja, hogyan váltak a határ menti provinciák a hatalom, a jog és a művészet monumentális építészeti központjaivá.",
      "journeyRationale": {
        "17": "Moesia Superior egykori székhelye fennmaradt légiós táborral, amfiteátrummal, római fürdőkkel és festett sírkamrákkal.",
        "16": "Galerius császár UNESCO-védett palotaegyüttese monumentális erődtornyokkal és világszínvonalú padlómozaikokkal.",
        "49": "Nagy Konstantin császári villabirtoka az ókori Naissusban, több mint 1000 m² fennmaradt római mozaikkal.",
        "45": "Az ókori római Naissus alapjaira épült oszmán erődfalak Nagy Konstantin szülővárosában.",
        "PKG-007": "Galerius császár UNESCO-védett palotaegyüttese monumentális erődtornyokkal és világszínvonalú padlómozaikokkal, a negotini kő borospincékkel kiegészítve.",
        "PKG-016": "Nagy Konstantin szülővárosa több mint 1000 m² fennmaradt római mozaikkal, oszmán erődfalakkal és a Ćele Kula emlékhellyel."
      }
    },
    "ru": {
      "visitorTakeaway": "Эта императорская подборка раскрывает ключевую роль Сербии в истории Поздней Римской империи и показывает, как приграничные провинции превратились в выдающиеся архитектурные центры власти, права и искусства.",
      "journeyRationale": {
        "17": "Столица Верхней Мёзии с сохранившимся легионным каструмом, амфитеатром, римскими термами и расписными гробницами.",
        "16": "Включённый в список ЮНЕСКО императорский дворцовый комплекс Галерия с монументальными крепостными башнями и напольными мозаиками мирового уровня.",
        "49": "Загородная императорская резиденция Константина Великого в античном Наисе, сохранившая более 1 000 м² римских мозаик.",
        "45": "Османские крепостные валы, возведённые на фундаментах античного римского Наиса на родине Константина Великого.",
        "PKG-007": "Включённый в список ЮНЕСКО императорский дворец Галерия с монументальными башнями и напольными мозаиками мирового уровня в сочетании с каменными винными погребами Неготина.",
        "PKG-016": "Родина Константина Великого, объединяющая более 1 000 м² сохранившихся римских мозаик, османские крепостные стены и Челе-Кулу."
      }
    },
    "zh": {
      "visitorTakeaway": "这组帝王遗迹精选展现了塞尔维亚在罗马帝国晚期的关键地位，揭示了昔日边疆行省如何蜕变为汇聚权力、法制与艺术的宏伟建筑中心。",
      "journeyRationale": {
        "17": "上默西亚行省首府遗址，完整保存罗马军团营地、圆形剧场、罗马浴场与彩绘墓室。",
        "16": "列入世界遗产名录的伽列里乌斯皇帝宫殿建筑群，以雄伟防御塔楼与世界级地面马赛克著称。",
        "49": "君士坦丁大帝在古纳伊苏斯修建的城郊行宫庄园，保存逾一千平方米罗马马赛克。",
        "45": "矗立于君士坦丁大帝故乡古纳伊苏斯罗马遗址地基之上的奥斯曼要塞城墙。",
        "PKG-007": "集列入世界遗产的伽列里乌斯皇帝宫殿雄伟塔楼、珍贵马赛克与内戈廷石砌酒窖于一体的深度体验。",
        "PKG-016": "探访君士坦丁大帝诞生地，串联逾一千平方米罗马马赛克、奥斯曼要塞城墙与骷髅塔遗址。"
      }
    }
  },
  "EC-005": {
    "sr": {
      "journeyRationale": {
        "51": "Najstarija očuvana gradska četvrt Beograda sa kaldrmisanim uličicama, istorijskim ateljeima i tihim vidikovcima nad rekom.",
        "58": "Kaldrmisane uličice Gardoša iz habzburškog doba koje vode ka tradicionalnim ribljim restoranima duž Dunava.",
        "23": "Nekadašnji industrijski silosi za žito na Dunavu preobraženi u otvoreni prostor javne umetnosti i gradske zajednice.",
        "10": "Intiman zanatski degustacioni prostor koji čuva autentično nasleđe srpskih voćnih rakija i kulturu domaćeg gostoprimstva."
      }
    },
    "de": {
      "visitorTakeaway": "Wer Verborgenes Belgrad erkundet, entdeckt abseits bekannter Wahrzeichen eine authentische Verbindung zum inneren Charakter und gelebten Rhythmus der Hauptstadt.",
      "journeyRationale": {
        "51": "Belgrads ältestes erhaltenes Stadtviertel mit Kopfsteinpflastergassen, historischen Ateliers und ruhigen Ausblicken über den Fluss.",
        "58": "Kopfsteinpflastergassen der Habsburgerzeit am Hügel Gardoš, die hinunter zu traditionsreichen Fischlokalen an der Donau führen.",
        "23": "Umgenutzte industrielle Getreidesilos an der Donau, verwandelt in einen offenen Raum für Kunst im Freien und Begegnung.",
        "10": "Intimer handwerklicher Verkostungsraum, der die authentische serbische Edelbrandtradition und gelebte Gastfreundschaft bewahrt."
      }
    },
    "es": {
      "visitorTakeaway": "Quienes recorren Belgrado oculto establecen un vínculo auténtico con el carácter más íntimo de la capital, lejos de los circuitos turísticos habituales.",
      "journeyRationale": {
        "51": "El barrio urbano conservado más antiguo de Belgrado, con callejuelas adoquinadas, talleres históricos y tranquilos miradores sobre el río.",
        "58": "Callejuelas empedradas de época Habsburgo en la colina de Gardoš que descienden hacia tradicionales tabernas de pescado junto al Danubio.",
        "23": "Antiguos silos industriales de grano a orillas del Danubio transformados en un espacio abierto de arte público y encuentro vecinal.",
        "10": "Íntimo espacio artesanal de degustación que preserva el auténtico legado de los destilados serbios y la hospitalidad local."
      }
    },
    "hu": {
      "visitorTakeaway": "A Rejtett Belgrád felfedezése a megszokott nevezetességeken túl valódi kapcsolódást ad a főváros bensőséges karakteréhez és mindennapi ritmusához.",
      "journeyRationale": {
        "51": "Belgrád legrégebbi fennmaradt városnegyede macskaköves utcákkal, történelmi műtermekkel és csendes folyóparti kilátópontokkal.",
        "58": "A Gardoš-domb Habsburg-kori macskaköves sikátorai, amelyek a Duna-part hagyományos halászcsárdáihoz vezetnek.",
        "23": "Újrahasznosított dunai ipari gabonasilók, amelyek szabadtéri köztéri művészeti és közösségi térré alakultak.",
        "10": "Bensőséges kézműves kóstolóhely, amely a szerb párlatkultúra hiteles örökségét és a helyi vendégszeretetet őrzi."
      }
    },
    "ru": {
      "visitorTakeaway": "Прогулка по маршруту «Скрытый Белград» дарит подлинное соприкосновение с внутренним характером столицы за пределами привычных туристических ориентиров.",
      "journeyRationale": {
        "51": "Старейший сохранившийся городской квартал Белграда с мощёными улочками, историческими мастерскими и тихими видами на реку.",
        "58": "Мощёные улочки холма Гардош габсбургской эпохи, спускающиеся к традиционным рыбным ресторанам на берегу Дуная.",
        "23": "Бывшие промышленные зерновые силосы на Дунае, превращённые в открытое пространство паблик-арта и городской жизни.",
        "10": "Камерная ремесленная дегустационная площадка, бережно хранящая традиции сербских дистиллятов и искреннего местного гостеприимства."
      }
    },
    "zh": {
      "visitorTakeaway": "走完“隐藏的贝尔格莱德”，旅人将在常规地标之外，真正触碰这座首都沉静而鲜活的内在气质。",
      "journeyRationale": {
        "51": "贝尔格莱德保存最古老的城市街区，汇集石板小巷、历史画室与静谧的河畔观景点。",
        "58": "加尔多什山哈布斯堡时期的鹅卵石旧巷，蜿蜒通往多瑙河畔的传统河鱼酒馆。",
        "23": "由多瑙河畔旧工业粮仓改造而成的露天公共艺术与社区空间。",
        "10": "雅致的手工品鉴空间，延续纯正塞尔维亚果酒工艺与温暖的在地待客文化。"
      }
    }
  }
}
$ec_wave2_payload$::jsonb;

  v_null_country_ec_ids TEXT[];
  v_missing_ec_ids TEXT[];
  v_unpublished_ec_ids TEXT[];
  v_published_pilots TEXT[];
  v_mismatched_stops TEXT[];

  v_col_id TEXT;
  v_locales JSONB;
  v_lang TEXT;
  v_patch JSONB;
  v_val TEXT;
  v_stop_id TEXT;
  v_stop_note TEXT;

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

  v_ec_rows_updated INTEGER := 0;
  v_fields_promoted INTEGER := 0;
BEGIN
  -- Serialize against concurrent Wave 2 execution or rollback
  PERFORM pg_advisory_xact_lock(2026121505);

  -- ---------------------------------------------------------------------------
  -- 1. Transactional Precondition Verification (Strict Country Isolation, Fail-Closed)
  --    Explicit RS required; EC-001..EC-005 must be published; EC-006..EC-008 remain draft.
  -- ---------------------------------------------------------------------------
  SELECT ARRAY_AGG(ec.id ORDER BY ec.id)
  INTO v_null_country_ec_ids
  FROM public.editorial_collections ec
  WHERE ec.id IN ('EC-001', 'EC-002', 'EC-003', 'EC-004', 'EC-005')
    AND (ec.country_code IS NULL OR BTRIM(ec.country_code) = '');

  IF COALESCE(array_length(v_null_country_ec_ids, 1), 0) > 0 THEN
    RAISE EXCEPTION
      'WAVE 2 ABORTED: Target editorial_collections have NULL or blank country_code (explicit RS required): %',
      v_null_country_ec_ids;
  END IF;

  SELECT ARRAY_AGG(k ORDER BY k)
  INTO v_missing_ec_ids
  FROM jsonb_object_keys(v_ec_wave2_payload) AS k
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.editorial_collections ec
    WHERE UPPER(BTRIM(ec.country_code)) = 'RS'
      AND ec.id = k
  );

  IF COALESCE(array_length(v_missing_ec_ids, 1), 0) > 0 THEN
    RAISE EXCEPTION
      'WAVE 2 ABORTED: Missing RS published collections with explicit country_code = ''RS'' in public.editorial_collections: %',
      v_missing_ec_ids;
  END IF;

  SELECT ARRAY_AGG(ec.id ORDER BY ec.id)
  INTO v_unpublished_ec_ids
  FROM public.editorial_collections ec
  WHERE UPPER(BTRIM(ec.country_code)) = 'RS'
    AND ec.id IN ('EC-001', 'EC-002', 'EC-003', 'EC-004', 'EC-005')
    AND ec.is_published IS NOT TRUE;

  IF COALESCE(array_length(v_unpublished_ec_ids, 1), 0) > 0 THEN
    RAISE EXCEPTION
      'WAVE 2 ABORTED: Expected EC-001..EC-005 to be published (is_published = TRUE): %',
      v_unpublished_ec_ids;
  END IF;

  SELECT ARRAY_AGG(ec.id ORDER BY ec.id)
  INTO v_published_pilots
  FROM public.editorial_collections ec
  WHERE UPPER(BTRIM(ec.country_code)) = 'RS'
    AND ec.id IN ('EC-006', 'EC-007', 'EC-008')
    AND ec.is_published IS TRUE;

  IF COALESCE(array_length(v_published_pilots, 1), 0) > 0 THEN
    RAISE EXCEPTION
      'WAVE 2 ABORTED: Unpublished pilot collections EC-006..EC-008 unexpectedly published: %',
      v_published_pilots;
  END IF;

  -- Verify exact 22 stop keys match live recommendation_ids across EC-001..EC-005
  SELECT ARRAY_AGG(ec.id ORDER BY ec.id)
  INTO v_mismatched_stops
  FROM public.editorial_collections ec
  WHERE UPPER(BTRIM(ec.country_code)) = 'RS'
    AND ec.id IN ('EC-001', 'EC-002', 'EC-003', 'EC-004', 'EC-005')
    AND (
      (SELECT ARRAY_AGG(s ORDER BY s) FROM unnest(ec.recommendation_ids) AS s)
      IS DISTINCT FROM
      (SELECT ARRAY_AGG(k ORDER BY k) FROM jsonb_object_keys(v_ec_wave2_payload -> ec.id -> 'sr' -> 'journeyRationale') AS k)
    );

  IF COALESCE(array_length(v_mismatched_stops, 1), 0) > 0 THEN
    RAISE EXCEPTION
      'WAVE 2 ABORTED: Live recommendation_ids differ from Wave 2 stop rationale keys on collection(s): %',
      v_mismatched_stops;
  END IF;

  -- ---------------------------------------------------------------------------
  -- 2. PUBLISHED EDITORIAL COLLECTIONS — EC-001 through EC-005 (explicit RS, is_published = TRUE)
  --    Populates ONLY missing/JSON-null/blank visitorTakeaway (de/es/hu/ru/zh) and
  --    journeyRationale stop keys (sr/de/es/hu/ru/zh). Preserves all existing values,
  --    is_published = TRUE, imagery, and recommendation_ids order.
  -- ---------------------------------------------------------------------------
  FOR v_col_id, v_locales IN
    SELECT key, value FROM jsonb_each(v_ec_wave2_payload)
  LOOP
    FOR v_col IN
      SELECT id, translations
      FROM public.editorial_collections
      WHERE id = v_col_id
        AND UPPER(BTRIM(country_code)) = 'RS'
        AND is_published = TRUE
      FOR UPDATE
    LOOP
      v_row_tr_was_null := (v_col.translations IS NULL);
      IF NOT v_row_tr_was_null AND jsonb_typeof(v_col.translations) <> 'object' THEN
        RAISE EXCEPTION
          'WAVE 2 ABORTED: Unexpected JSONB type on public.editorial_collections.translations (id=%, type=%). Expected JSON object.',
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
            'WAVE 2 ABORTED: Unexpected JSONB type on public.editorial_collections.translations->% (id=%, type=%). Expected JSON object.',
            v_lang, v_col.id, jsonb_typeof(v_orig_tr -> v_lang);
        END IF;

        v_orig_lang_obj := CASE
          WHEN v_locale_existed_before THEN v_orig_tr -> v_lang
          ELSE '{}'::jsonb
        END;
        v_lang_obj := v_orig_lang_obj;

        -- 2a. visitorTakeaway (DE, ES, HU, RU, ZH) — blank/null/missing-only + strict JSONB type check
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
                  'WAVE 2 ABORTED: Unexpected JSONB type on public.editorial_collections (id=%, locale=%, field=visitorTakeaway, type=%). Refusing to overwrite populated non-string value.',
                  v_col.id, v_lang, v_existing_type;
              END IF;
            END IF;

            IF v_should_populate THEN
              v_lang_obj := jsonb_set(v_lang_obj, ARRAY['visitorTakeaway'], to_jsonb(v_val), TRUE);

              INSERT INTO public.translation_backfill_wave2_backup_20261215 (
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

        -- 2b. journeyRationale.<stopId> (SR, DE, ES, HU, RU, ZH) — blank/null/missing-only + strict JSONB type check
        IF v_patch ? 'journeyRationale'
           AND jsonb_typeof(v_patch -> 'journeyRationale') = 'object' THEN
          v_container_existed_before := (v_orig_lang_obj ? 'journeyRationale');
          IF v_container_existed_before
             AND jsonb_typeof(v_orig_lang_obj -> 'journeyRationale') <> 'object' THEN
            RAISE EXCEPTION
              'WAVE 2 ABORTED: Unexpected JSONB type on public.editorial_collections (id=%, locale=%, field=journeyRationale, type=%). Expected JSON object.',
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
                  'WAVE 2 ABORTED: Unexpected JSONB type on public.editorial_collections (id=%, locale=%, field=journeyRationale.%, type=%). Refusing to overwrite populated non-string value.',
                  v_col.id, v_lang, v_stop_id, v_existing_type;
              END IF;
            END IF;

            IF v_should_populate THEN
              v_jr_obj := jsonb_set(v_jr_obj, ARRAY[v_stop_id], to_jsonb(v_stop_note), TRUE);

              INSERT INTO public.translation_backfill_wave2_backup_20261215 (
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
          AND is_published = TRUE;
        v_ec_rows_updated := v_ec_rows_updated + 1;
      END IF;
    END LOOP;
  END LOOP;

  RAISE NOTICE
    'IDEMO Wave 2 SSOT promotion complete: ec_rows_updated=%, fields_promoted=%',
    v_ec_rows_updated, v_fields_promoted;
END;
$wave2_forward$;

COMMIT;
