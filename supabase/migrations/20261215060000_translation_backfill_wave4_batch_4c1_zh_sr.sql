-- =============================================================================
-- IDEMO — TRANSLATION BACKFILL WAVE 4, BATCH 4C-1: ZH COMPLETION + SR/ZH PLACEHOLDERS + G-09 SR SYNC
-- Migration: 20261215060000_translation_backfill_wave4_batch_4c1_zh_sr.sql
--
-- STATUS: PREPARED FOR CREATOR REVIEW (GATE 2 / GATE 3 REPOSITORY ARTIFACT)
--         DO NOT EXECUTE WITHOUT EXPLICIT GATE 5 DEPLOYMENT AUTHORISATION.
--
-- Generated deterministically by: scripts/generateWave4BatchSql.ts 4C-1
-- Governance Framework v1.0 (APPROVED, 23 July 2026)
--
-- Reconciled Scope (45 distinct published explicit-RS recommendations):
--   1. Missing ZH core (22 rows × 4 fields = 88 logical/physical JSONB writes; incl. G-09)
--   2. Missing ZH location-only (10 rows × 1 field = 10 logical/physical JSONB writes; 155..164)
--   3. Confirmed SR English placeholders (13 rows: 26 prose + 10 non-invariant locations = 36 logical fields -> 72 mirrored JSONB + _sr column writes; 125 Topola, 126 Niš, 144 Subotica preserved)
--   4. Confirmed ZH English placeholders (13 rows: 26 prose + 13 locations = 39 logical/physical JSONB writes)
--   5. Authorized ZH title refinements (2 rows: 126, 132 = 2 logical/physical JSONB writes)
--   6. G-09 SR JSONB mirror sync (1 row × 4 fields = 4 JSONB writes from live authoritative _sr columns)
--   Total: 179 logical fields / 215 physical writes.
--
-- Safeguards:
--   - Atomic transaction (BEGIN ... COMMIT) serialized with pg_advisory_xact_lock(2026121506).
--   - Shared private RLS-locked service_role-only provenance table:
--       public.translation_backfill_wave4_backup_20261215 (keyed by batch_id = '4C-1').
--   - Strict explicit country isolation: UPPER(BTRIM(country_code)) = 'RS' AND is_published = TRUE.
--   - Strict JSONB type safety: ABORTS on any unexpected non-object container or populated non-string leaf.
--   - Exact audited original-value matching required before replacing any populated placeholder or title.
--   - Zero mutations to imagery, publication flags, partner states, coordinates, or unrelated JSONB keys.
--   - Idempotent: re-running executes 0 UPDATEs and 0 backup INSERTs when already applied.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 0. Shared Private Service-Role-Only Wave 4 Provenance Backup Table
--    Reused safely across all Wave 4 batches (4C-1 .. 4C-6); keyed by batch_id
--    so each batch remains independently reversible without extra tables.
-- -----------------------------------------------------------------------------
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

COMMENT ON TABLE public.translation_backfill_wave4_backup_20261215 IS
  'Shared private service_role-only rollback provenance snapshot for Wave 4 Serbia recommendation translation batches (4C-1..4C-6). Keyed by batch_id so every batch is independently reversible while preserving pre-existing identical values, blank/null forms, and subsequent editorial edits.';

DO $wave4_4c1_forward$
DECLARE
  v_batch_id CONSTANT TEXT := '4C-1';

  v_zh_missing_core CONSTANT JSONB := $zh_core_payload$
{
  "149": {
    "title": "贝尔格莱德当代艺术博物馆",
    "shortDescription": "贝尔格莱德展示二十至二十一世纪南斯拉夫及塞尔维亚现当代艺术的核心殿堂，坐落于乌什切公园内备受赞誉的1965年现代主义地标建筑之中。",
    "longDescription": "贝尔格莱德当代艺术博物馆（MSUB）由建筑师伊万卡·拉斯波波维奇与伊万·安蒂奇设计，于1965年落成，是南斯拉夫现代主义建筑的杰作。博物馆矗立于萨瓦河与多瑙河交汇处的乌什切公园，由六座彼此相连的晶体立方体构成，自然天光倾洒展厅。馆内珍藏逾八千件作品，完整呈现自1900年至今南斯拉夫与塞尔维亚先锋派、超现实主义及观念艺术的蓬勃脉络。",
    "location": "贝尔格莱德·乌什切公园"
  },
  "150": {
    "title": "柳比察王妃官邸",
    "shortDescription": "坐落于历史悠久的科桑契奇花环街区，这座十九世纪王室官邸巧妙融合了巴尔干奥斯曼建筑传统与中欧室内装饰风韵。",
    "longDescription": "柳比察王妃官邸建于1829至1831年间，由米洛什·奥布雷诺维奇大公为其家族与王妃柳比察兴建，是贝尔格莱德建筑史上极具转折意义的历史地标。官邸位于科桑契奇花环街区、毗邻圣米迦勒主教座堂，既保留了中庭会客厅（divanhana）与挑窗等传统巴尔干奥斯曼建筑语汇，又融入欧洲古典主义室内陈设。如今作为贝尔格莱德城市博物馆分馆，馆内完整呈现十九世纪原装家具、毕德迈雅客厅及历史肖像藏品。",
    "location": "贝尔格莱德·科桑契奇花环街区"
  },
  "151": {
    "title": "内博伊沙塔",
    "shortDescription": "矗立于贝尔格莱德要塞脚下的十五世纪火炮防御塔，曾扼守多瑙河水门，如今以四层多媒体展陈讲述巴尔干争取自由的历史。",
    "longDescription": "内博伊沙塔建于约1460年匈牙利国王马加什·科尔温统治时期，是贝尔格莱德要塞下城保存最完好的中世纪火炮防御塔。这座八角形四层石砌堡垒扼守萨瓦河与多瑙河交汇的水门，曾在抵御奥斯曼围城战中发挥关键作用。此后几个世纪，奥斯曼帝国将其改作森严地牢，希腊革命先驱里加斯·费雷奥斯于1798年在此遇害。如今塔内四层空间设有现代多媒体展览，系统呈现多瑙河防务史、奥斯曼狱史与十九世纪巴尔干独立抗争历程。",
    "location": "贝尔格莱德要塞·下城"
  },
  "152": {
    "title": "塞尔维亚文化协会美术馆",
    "shortDescription": "诺维萨德的文化珍宝库，荟萃三个世纪的塞尔维亚艺术精华，从后拜占庭圣像画一路延伸至二十世纪现代主义。",
    "longDescription": "塞尔维亚文化协会（Matica Srpska）于1826年创立于佩斯，是塞尔维亚民族历史最悠久的文化与学术机构；其美术馆创立于1847年，并随协会于1864年迁至诺维萨德。美术馆坐落于美术馆广场一座典雅的新古典主义建筑内，珍藏逾万件十八至二十世纪塞尔维亚视觉艺术精品，涵盖珍稀后拜占庭圣像画、乌罗什·普雷迪奇与帕亚·约万诺维奇的十九世纪毕德迈雅及浪漫主义名作，以及早期现代主义代表作。馆内以亲切易懂的策展方式、触觉体验站与丰富的教育活动而广受赞誉。",
    "location": "诺维萨德·美术馆广场"
  },
  "153": {
    "title": "巴伊拉克利清真寺",
    "shortDescription": "贝尔格莱德现存唯一的历史奥斯曼清真寺，始建于约1575年的多尔乔尔老街区，完整留存纯正的石砌伊斯兰建筑风貌。",
    "longDescription": "巴伊拉克利清真寺建于约1575年奥斯曼统治时期，是贝尔格莱德历史上两百余座清真寺中唯一延续至今仍在使用的古寺。它坐落于历史悠久的多尔乔尔街区耶夫雷姆领主街，采用单圆顶石砌结构与石质宣礼塔，比例典雅纯正。因昔日曾在此升旗示意全城清真寺同步礼拜，故得名“旗帜清真寺”。今日它仍是活跃的礼拜场所，也是贝尔格莱德多元信仰历史的有力见证。",
    "location": "贝尔格莱德·多尔乔尔"
  },
  "154": {
    "title": "尼什国家博物馆考古陈列厅",
    "shortDescription": "精粹荟萃的尼什考古宝库，集中珍藏来自古纳伊苏斯与梅迪亚纳皇室庄园的非凡罗马帝国文物。",
    "longDescription": "尼什国家博物馆考古陈列厅位于尼什市中心尼古拉·帕希奇街59号，系统展示该地区自新石器时代至中世纪的丰厚考古遗存。馆藏核心为出土自古罗马纳伊苏斯城与梅迪亚纳皇室别墅的顶级帝国文物，包括阿斯克勒庇俄斯与许癸厄亚大理石雕像、罗马青铜军盔、黄金饰品以及君士坦丁大帝时期的钱币与铭文。在探访附近的梅迪亚纳遗址与尼什要塞前后，这里都是不可或缺的历史文化序章。",
    "location": "尼什市中心"
  },
  "F1-01": {
    "title": "尔坦山金字塔峰登顶徒步",
    "shortDescription": "攀登尔坦山标志性的石灰岩金字塔主峰希利亚克，饱览塞尔维亚东部360度群山全景，邂逅珍稀草本植物与当地传奇民间故事。",
    "longDescription": "尔坦山以近乎对称的金字塔形主峰希利亚克（海拔1565米）闻名遐迩。南坡登山步道先穿行于茂密的山毛榉林，随后跃上开阔的石灰岩山脊。登顶之后，蒂莫克河谷的壮阔画卷尽收眼底，沿途可见著名的尔坦山野生香草茶（山地风轮菜）以及山顶圣乔治小礼拜堂的历史遗迹。",
    "location": "博列瓦茨 / 尔坦山"
  },
  "F1-02": {
    "title": "米焦尔高海拔峰脊徒步",
    "shortDescription": "沿斯塔拉山宁静的高山界脊登顶塞尔维亚中部最高峰，漫步辽阔的亚高山草甸，尽享开阔群山远景。",
    "longDescription": "米焦尔峰（海拔2169米）是斯塔拉山脉位于塞尔维亚与保加利亚边境的最高峰。步道自巴宾祖布滑雪木屋一带启程，循着宽阔起伏的高山草甸山脊蜿蜒而上。全程无需技术攀登即可感受高海拔徒步的畅快，沿途掠过季节性山泉与生机盎然的高山草原。",
    "location": "斯塔拉山 / 克尼亚热瓦茨"
  },
  "F1-03": {
    "title": "苏瓦山山脊穿越与特雷姆峰",
    "shortDescription": "穿越苏瓦山如刀锋般险峻的石灰岩山脊，登顶特雷姆峰（1810米），领略塞尔维亚东南部最具震撼力的高山喀斯特风光。",
    "longDescription": "苏瓦山（意为“干燥之山”）以马蹄形喀斯特山脊与垂直石灰岩绝壁著称。徒步从尼什卡温泉附近的博亚尼内沃德出发，经少女墓垭口一路考验体能，最终抵达主峰特雷姆。沿途崖壁视野极其震撼，可俯瞰辽阔的扎普拉涅山谷全景。",
    "location": "尼什卡温泉 / 苏瓦山"
  },
  "F1-04": {
    "title": "拉亚茨高山草甸环线徒步",
    "shortDescription": "在距贝尔格莱德仅两小时车程的拉亚茨山，漫步平缓起伏的高山草甸、针叶林与开阔观景台，享受轻松惬意的高原徒步。",
    "longDescription": "拉亚茨山隶属苏沃博尔山群，是一处平易近人的轻徒步胜地。环线步道串联起山间木屋、一战纪念碑以及俯瞰舒马迪亚丘陵的青翠草脊，非常适合一日郊游、家庭漫步与品尝传统山地家常美味。",
    "location": "利格 / 苏沃博尔山"
  },
  "F1-05": {
    "title": "大什特尔巴茨多瑙河峡谷步道",
    "shortDescription": "穿行杰尔达普国家公园登顶大什特尔巴茨峰（768米），立于峭壁之巅俯瞰多瑙河最狭窄壮观的铁门峡谷。",
    "longDescription": "俯瞰气势磅礴的铁门卡赞峡谷，通往大什特尔巴茨峰的步道穿过茂密的橡树与鹅耳枥森林保护区，经普洛切林站一路攀升。立于峰顶悬崖之上，脚下近八百米处碧绿奔涌的多瑙河在此骤然收窄至不足一百五十米宽，景象扣人心弦。",
    "location": "杰尔达普国家公园 / 下米拉诺瓦茨"
  },
  "F1-06": {
    "title": "斯托洛维山野马山脊步道",
    "shortDescription": "漫步俯瞰伊巴尔河谷的斯托洛维山草甸山脊，在苍茫辽阔的高山牧场间偶遇自由驰骋的半野生马群。",
    "longDescription": "位于克拉列沃附近的斯托洛维山以卡马里什特山脊（海拔1375米）及常年自由漫游于开阔山坡的半野生马群而闻名。步道从布雷兹纳启程，穿过如茵的高山草甸，远眺中世纪马格利奇城堡与伊巴尔河峡谷的壮丽山河。",
    "location": "克拉列沃 / 斯托洛维山"
  },
  "F1-07": {
    "title": "迪夫奇巴雷双峰轻徒步",
    "shortDescription": "马连高原上一条平缓友好的家庭山地步道，串联黑峰与戈卢巴茨两座林木葱郁的山顶与开阔观景点。",
    "longDescription": "坐落于瓦列沃高地的迪夫奇巴雷四季皆宜轻徒步。这条步道串联黑峰（1096米）与戈卢巴茨峰（1050米）两座标志性山头，穿行于松林、泥炭草甸与静谧山脊之间，可尽览塞尔维亚西部的秀美群山。",
    "location": "迪夫奇巴雷 / 马连山"
  },
  "F1-08": {
    "title": "别利亚尼察高原与瀑布脊线步道",
    "shortDescription": "从郁郁葱葱的利西内喀斯特瀑布谷地向上攀登，踏入清幽辽阔的别利亚尼察石灰岩高山高原（1339米）。",
    "longDescription": "有别于轻松的河谷观光，这条山地步道始于大布克喀斯特泉源，穿过浓密山毛榉林稳步攀升至别利亚尼察石灰岩山脊。登高之后视野豁然开朗，连绵的高山牧场、喀斯特漏斗与塞尔维亚东部的远山尽收眼底。",
    "location": "德斯波托瓦茨 / 别利亚尼察山"
  },
  "F1-09": {
    "title": "科帕奥尼克天座山脊与梅托杰秘境徒步",
    "shortDescription": "在滑雪道之外探索科帕奥尼克的另一面，沿高海拔山脊串联古老的天座圣地遗址与清幽的梅托杰自然保护区。",
    "longDescription": "远离冬季滑雪度假设施，科帕奥尼克国家公园展现出纯净原始的亚高山生态。步道穿越意为“天座”的内贝斯克·斯托利采山脊，远眺周边群山轮廓，随后下行至受保护的梅托杰清泉圣境，步履所至皆是静谧山风。",
    "location": "科帕奥尼克国家公园"
  },
  "F1-10": {
    "title": "波夫伦三峰山地穿越",
    "shortDescription": "探访小波夫伦、中波夫伦与大波夫伦三座清幽山峰，穿行瓦列沃群山腹地的古老山毛榉林与高原牧场。",
    "longDescription": "波夫伦是瓦列沃山脉最高峰群（小波夫伦海拔1347米）。穿越步道将三座主峰一线相连，蜿蜒于绿荫如盖的阔叶林、石灰岩露头与远离喧嚣的孤寂高山草甸之间，尽显塞尔维亚西部山野本色。",
    "location": "瓦列沃群山 / 波夫伦山"
  },
  "G-05": {
    "title": "舒马迪亚传统奥帕纳克皮鞋手作坊",
    "shortDescription": "近距离观摩传统鞋匠以植鞣牛皮条手工编织塞尔维亚标志性的翘尖皮鞋（奥帕纳克），领略传承百年的舒马迪亚皮艺。",
    "longDescription": "奥帕纳克是塞尔维亚最具代表性的传统皮鞋，以精密的手工编织工艺闻名。在舒马迪亚手作坊中，老匠人将植鞣皮革裁成细条，细心编织鞋底并塑出舒马迪亚风格标志性的上翘鞋尖（kljun）。现场演示展现古法工具、制革技艺与民族服饰文化的鲜活脉络。",
    "location": "克拉古耶瓦茨 / 舒马迪亚"
  },
  "G-06": {
    "title": "格拉达茨与米奥尼察活态水磨坊",
    "shortDescription": "探访依托清澈喀斯特溪流运转数百年木结构水磨坊，观看沉重石磨将玉米缓缓研磨成新鲜石磨粗面粉。",
    "longDescription": "在纯净的格拉达茨河与科卢巴拉河支流沿岸，历史悠久的木造水磨坊至今延续着生生不息的制粉传统。溪水经木槽推动卧式水轮，带动厚重天然石磨将本地玉米、荞麦与小麦慢磨成营养丰富的粗粮面粉。旅人可观看磨坊主调节水闸、细赏质朴木构建筑，并带走新鲜现磨的石磨谷粉。",
    "location": "瓦列沃 / 格拉达茨河"
  },
  "G-08": {
    "title": "斯雷姆橡木与洋槐制桶传统工坊",
    "shortDescription": "走进斯雷姆传统制桶工坊，看老桶匠以明火烤弯自然风干的橡木与洋槐木板，手工箍制陈酿葡萄酒与果酒的木桶。",
    "longDescription": "斯雷姆深厚的酿酒与拉基亚果酒文化离不开技艺精湛的制桶匠（pinteri）。匠人甄选自然风干的本地橡木与洋槐木，刨制弧形桶板，在明火炉膛上烘烤使其柔韧弯曲而不开裂，再锤紧厚重铁箍定型。旅人可现场观摩刨板、火烤烘香与箍桶全过程。",
    "location": "斯雷姆斯卡米特罗维察 / 弗鲁什卡戈拉"
  },
  "G-09": {
    "title": "斯夫尔利格牧笛与风笛手工雕刻坊",
    "shortDescription": "探寻塞尔维亚东南部传统木笛（frula）与斯夫尔利格风笛（gajde）的手工雕刻、定音与试奏工艺。",
    "longDescription": "斯夫尔利格一带以深厚的民间音乐传统与民族管乐制作名匠而闻名。匠人精选自然阴干的李木、枫木与黄杨木，经手工钻孔、雕琢音孔并细致校音，赋予每件乐器纯正音色。探访中可观摩木笛雕制、角首风笛组装，并聆听简短而地道的传统原声演奏。",
    "location": "斯夫尔利格 / 塞尔维亚东部"
  },
  "G-10": {
    "title": "佩什特尔高原手工奶酪牧户",
    "shortDescription": "走进佩什特尔高海拔山间牧户，品尝以传统木桶盐水熟成的著名谢尼察手工白奶酪。",
    "longDescription": "在长风拂过的佩什特尔高原，牛羊悠然放牧于辽阔高山草场，产出的优质鲜奶成就了享誉塞尔维亚的谢尼察奶酪。当地牧户世代坚守传统工艺，将鲜奶凝乳后置入木桶盐水中静静熟成。旅人在此感受淳朴的高原待客之道，探访传统乳品窖藏，并品鉴地道手工奶酪。",
    "location": "谢尼察 / 佩什特尔高原"
  },
  "PKG-028": {
    "title": "科瓦契察素人艺术画室与巴纳特手作遗产",
    "shortDescription": "走进科瓦契察斯洛伐克素人画派大师色彩斑斓的画室，近观传统画架绘画与制琴技艺，感受巴纳特的织布与陶艺文脉。",
    "longDescription": "科瓦契察是享誉世界的艺术小镇，自二十世纪四十年代以来，当地斯洛伐克社群孕育出独树一帜的素人画派。除素人艺术美术馆之外，这段深度行程还将引领旅人步入包括苏珊娜·哈卢波娃传承画室在内的活跃家庭画室、手工小提琴作坊与巴纳特传统织布机前，并佐以当地农庄的慢享潘诺尼亚风味，致敬质朴而鲜活的民族艺术传承。",
    "location": "巴纳特·科瓦契察与帕迪纳"
  }
}
$zh_core_payload$::jsonb;

  v_zh_missing_loc CONSTANT JSONB := $zh_loc_payload$
{
  "155": "帕利奇 / 苏博蒂察",
  "156": "弗鲁什卡戈拉·内拉丁",
  "157": "巴尼亚科维利亚查 / 德里纳河",
  "158": "大普拉纳",
  "159": "小伊焦什",
  "160": "克尼亚热瓦茨·伊诺沃 / 斯塔拉山",
  "161": "拉扎雷瓦茨·特尔布什尼察",
  "162": "弗鲁什卡戈拉·弗尔德尼克",
  "163": "巴拉耶沃·巴切瓦茨",
  "164": "马连山·米奥尼察 / 科斯耶里奇"
}
$zh_loc_payload$::jsonb;

  v_sr_placeholders CONSTANT JSONB := $sr_ph_payload$
{
  "103": {
    "shortDescription": "Istražite Lazarev kanjon, najdublji i najduži kanjon istočne Srbije, u spoju sa raskošnim Zlotskim pećinama. Surov, dramatičan kraški predeo sa upečatljivim vidikovcima, bogatim biodiverzitetom i dubokim praistorijskim pećinskim dvoranama.",
    "longDescription": "Lazarev kanjon je dramatična krečnjačka klisura usečena u istočne obronke Kučajskih planina. Kao najdublji kanjon istočne Srbije, svojim strmim liticama čuva jedinstvenu reliktnu floru i faunu. U spoju sa Zlotskim pećinama — pre svega Lazarevom pećinom, poznatom po nalazima ostataka praistorijskih ljudi, fosilnim kostima pećinskog medveda i raskošnim stalaktitnim dvoranama — ovo iskustvo pruža uzbudljiv ulazak u divlje kraško srce zemlje.",
    "location": "Okolina Bora"
  },
  "109": {
    "shortDescription": "Aktivan dan u prirodi kroz klisuru poznatu kao „srpska Sveta gora“. Spaja pešačenje iznad dramatičnih rečnih meandara sa obilaskom manastira skrivenih u gustoj šumi.",
    "longDescription": "Ovčarsko-kablarsku klisuru usekla je Zapadna Morava između vrhova planina Ovčar i Kablar. Poznata po deset srednjovekovnih manastira podignutih uz litice tokom osmanskog doba, ova oblast spaja netaknutu prirodu i duboko duhovno nasleđe. Aktivna ruta vodi vijugavim stazama uz čist planinski vazduh, izvore mineralne vode i istorijsko kameno graditeljstvo.",
    "location": "Okolina Čačka"
  },
  "113": {
    "shortDescription": "Izuzetan močvarni rezervat u Vojvodini koji okuplja stotine vrsta retkih ptica selica. Uživajte u tihoj vožnji čamcem i fotografisanju među poljima lokvanja.",
    "longDescription": "Carska bara je izuzetno barsko stanište nadomak reke Begej. Kao stanište više od 250 vrsta ptica, među kojima su retke čaplje i kormorani, predstavlja međunarodno zaštićeno ramsarsko područje. Vožnja čamcem vodi mirnim kanalima ispod gustih drvoreda vrba i pruža spokojno jutro posmatranja ptica, mekog svetla za fotografisanje i potpune tišine.",
    "location": "Okolina Zrenjanina"
  },
  "116": {
    "shortDescription": "Blaga šumska staza u Nacionalnom parku Tara koja povezuje manastir Rača iz 13. veka sa bistrim planinskim izvorima.",
    "longDescription": "Mirna ruta počinje kod manastira Rača, poznatog po čuvanju srpske rukopisne tradicije, i vodi duž bistre reke Rače kroz bukove i smrčeve šume do smaragdnog izvora Lađevac.",
    "location": "Nacionalni park Tara"
  },
  "117": {
    "shortDescription": "Pažljivo osmišljena višednevna ruta kroz prirodu istočne Srbije, duž gustih šuma, krečnjačkih litica i snažnih kraških vrela.",
    "longDescription": "Zamišljena kao sadržajno putovanje automobilom, ova ruta povezuje najupečatljivije prirodne dragulje istočne Srbije, uključujući Krupajsko vrelo, Gornjačku i Ždrelsku klisuru i raskošni vodopad Veliki Buk. Putnici otkrivaju kraj prožet starim vlaškim predanjima, bogatom geološkom baštinom i seoskim kafanama u kojima se služe homoljski med i ovčiji sir.",
    "location": "Istočna Srbija"
  },
  "125": {
    "shortDescription": "Posetite raskošni kraljevski mauzolej od belog mermera dinastije Karađorđević u Topoli, čuven po jednoj od najvećih zbirki mozaika na svetu.",
    "longDescription": "Na vrhu brda Oplenac uzdiže se Crkva Svetog Đorđa, mauzolej srpske i jugoslovenske kraljevske porodice. Njena unutrašnjost ukrašena je zadivljujućim mozaicima od 40 miliona kockica u 15.000 nijansi, koji verno prenose najlepše freske srpskih srednjovekovnih manastira. Iskustvo se zaokružuje posetom istorijskoj Kraljevoj vinariji, osnovanoj 1930. godine na sunčanim padinama Šumadije."
  },
  "126": {
    "shortDescription": "Narativna kulturna ruta koja istražuje slojevito istorijsko pamćenje najvećeg grada južne Srbije, od rimskog carskog nasleđa do potresnih savremenih sećanja.",
    "longDescription": "Ova pažljivo osmišljena kulturna tura vodi putnike kroz ključne istorijske slojeve Niša. Među najvažnijim tačkama su Medijana, carsko imanje rimskog imperatora Konstantina Velikog, potresna Ćele-kula podignuta 1809. godine i istorijska Niška tvrđava, u promišljenom spoju istorije, porodičnog sećanja i čuvenog južnosrpskog gostoprimstva."
  },
  "129": {
    "shortDescription": "Pažljivo odabrana srednjovekovna ruta koja vas vodi do manje poznatih, skrovitih utvrđenja i dragocenih arhitektonskih spomenika.",
    "longDescription": "Namenjena putnicima koji traže tihu autentičnost, ova ruta otkriva fortifikaciono i graditeljsko nasleđe izvan glavnih turističkih tokova. Obuhvata kamene ruševine Soko grada na litici i manastir Mileševu, čuven po fresci Belog anđela. Ove izdvojene doline nude dubok mir, spokojna zdanja bez gužve i iskren dodir sa starom srpskom istorijom.",
    "location": "Centralna i Južna Srbija"
  },
  "132": {
    "shortDescription": "Bezvremeno selo sa oko 270 kamenih vinskih podruma u istočnoj Srbiji, za degustaciju prokupca i tamjanike.",
    "longDescription": "Rajačke pimnice su jedinstvena celina kamenih podruma iz 18. i 19. veka izgrađenih isključivo za proizvodnju i čuvanje vina. Šetnja uskim kamenim sokacima u sumrak vodi u porodične podrume i degustacije.",
    "location": "Selo Rajac"
  },
  "136": {
    "shortDescription": "Odabrana vinska vožnja i degustacija po malim, porodičnim vinarijama posvećenim autohtonim sortama poput grašca i sile.",
    "longDescription": "Izdvojte se iz komercijalnih vinskih ruta i sedite za privatne degustacione stolove malih vinara Fruške gore. Otkrijte preporod grašca, stare bele sorte, i savremenih kupaža oblikovanih jedinstvenom mikroklimom Dunava, uz domaći hleb, lokalne delikatese i laganu šetnju vinogradima u zalazak sunca.",
    "location": "Obronci Fruške gore"
  },
  "143": {
    "shortDescription": "Tematska pešačka tura posvećena arhitektonskom razvoju Beograda, od detalja secesije do brutalističkih blokova i savremenih galerija.",
    "longDescription": "Iskoraknite iz uobičajenog razgledanja i upoznajte urbano tkivo Beograda kroz njegove karakteristične arhitektonske celine. Pažljivo odabrana trasa spaja klasična secesijska zdanja starog jezgra, modernističku arhitekturu posleratnih trgova i žive savremene galerije koje ocrtavaju istoriju srpskog graditeljstva.",
    "location": "Beograd"
  },
  "144": {
    "shortDescription": "Doživite secesijska remek-dela Subotice obasjana toplim večernjim svetlom, uz mirnu i profinjenu večeru za kraj dana.",
    "longDescription": "U sumrak, raskošna Gradska kuća, Sinagoga i secesijske fasade Subotice oživljavaju pod toplom arhitektonskom rasvetom. Nastaje spokojna, gotovo filmska večernja šetnja kroz nasleđe dizajna, koju je najlepše završiti čašom domaćeg vina i laganom večerom u otmenom ambijentu severa zemlje."
  },
  "147": {
    "shortDescription": "Mirno banjsko utočište poznato po prirodnoj alkalnoj Prolom vodi, u spoju sa spokojnim šetnjama među drevnim vulkanskim stenama.",
    "longDescription": "Prolom Banja smeštena je na jugu Srbije, okružena zelenim obroncima planine Radan. Cenjena zbog svoje čiste, nisko mineralizovane prirodne vode, ova tiha banja nudi programe opuštanja, šumske staze i slikovite stare crkve. U spoju sa izletom do neobičnih geoloških stubova Đavolje varoši, donosi skladno i lagano putovanje posvećeno odmoru i prirodi.",
    "location": "Južna Srbija"
  }
}
$sr_ph_payload$::jsonb;

  v_zh_placeholders CONSTANT JSONB := $zh_ph_payload$
{
  "103": {
    "shortDescription": "探索塞尔维亚东部最深、最长的拉扎列夫峡谷，并探访气势宏伟的兹洛特洞穴。这片粗犷而震撼的喀斯特地貌汇聚壮丽观景点、丰富生物多样性与深邃的史前洞穴廊道。",
    "longDescription": "拉扎列夫峡谷深切于库恰伊山脉东麓，是塞尔维亚东部最深的石灰岩峡谷，其垂直岩壁间保存着珍稀的第三纪动植物群落。与兹洛特洞穴——尤其是以古人类化石遗存、洞熊骨骼化石与精美钟乳石大厅闻名的拉扎列娃洞穴——串联探访，将为您开启一段深入狂野喀斯特腹地的难忘旅程。",
    "location": "博尔附近"
  },
  "109": {
    "shortDescription": "在素有“塞尔维亚阿索斯山”美誉的峡谷中度过沉浸式户外时光，将蜿蜒河湾徒步与隐匿于密林中的中世纪修道院探访融为一体。",
    "longDescription": "西摩拉瓦河在奥夫查尔山与卡布拉尔山之间雕琢出壮丽的奥夫查尔-卡布拉尔峡谷。峡谷因奥斯曼时期建于峭壁密林间的十座中世纪修道院而闻名，自然野趣与深厚灵修传统和谐相融。这条活力路线沿着蜿蜒山径展开，沿途可享清新山风、天然矿泉与古朴石砌建筑。",
    "location": "查查克附近"
  },
  "113": {
    "shortDescription": "沃伊伏丁那极具魅力的湿地自然保护区，栖息着数百种珍稀候鸟。乘小舟静静滑过睡莲摇曳的水道，尽享观鸟与摄影之乐。",
    "longDescription": "沙皇沼泽（Carska Bara）坐落于贝盖伊河畔，是一处列入国际拉姆萨尔名录的珍贵湿地生态系统，栖息着超过二百五十种鸟类，包括珍稀苍鹭与鸬鹚。晨间乘舟穿行于浓密垂柳掩映的宁静水巷，在柔和晨光与纯粹静谧中观鸟采风，令人流连忘返。",
    "location": "兹雷尼亚宁附近"
  },
  "116": {
    "shortDescription": "塔拉国家公园内一条平缓静谧的林间步道，连接13世纪拉查修道院与清澈山泉。",
    "longDescription": "步道始于以保存手抄古籍闻名的拉查修道院，沿清澈的拉查河穿过茂密的山毛榉与云杉林，通往碧绿的拉杰瓦茨山泉。",
    "location": "塔拉国家公园"
  },
  "117": {
    "shortDescription": "一条精心串联的自然环线，穿行于塞尔维亚东部的幽深森林、石灰岩峭壁与奔涌清泉之间。",
    "longDescription": "这条内容丰沛的自驾探索路线将塞尔维亚东部最具代表性的自然奇观一线相连，涵盖克鲁帕伊清泉、日德雷洛峡谷与雄伟的大布克瀑布。旅人不仅能领略奇绝的地质风貌，还能走进古老的瓦拉几亚民间传统，在质朴山间小馆品尝霍莫列蜂蜜与牧场羊奶酪。",
    "location": "塞尔维亚东部"
  },
  "125": {
    "shortDescription": "探访托波拉卡拉乔尔杰维奇王朝气势恢宏的白色大理石王室陵寝，欣赏世界规模最宏大的马赛克艺术珍藏之一。",
    "longDescription": "矗立于奥普莱纳茨山巅的圣乔治教堂是塞尔维亚与南斯拉夫王室陵寝。教堂内部由四千万块、涵盖一万五千种色彩的马赛克镶嵌而成，精妙重现塞尔维亚最杰出中世纪修道院壁画的华彩。行程还可搭配探访始建于1930年的历史王室酒庄，感受舒马迪亚向阳坡地的酿酒文脉。",
    "location": "托波拉"
  },
  "126": {
    "shortDescription": "一条富有人文叙事感的文化路线，层层打开塞尔维亚南部最大城市的历史记忆，从罗马帝国遗风直至近代沧桑岁月。",
    "longDescription": "这趟精心策划的文化之旅带领旅人走读尼什深厚的历史记忆。亮点包括罗马皇帝君士坦丁大帝的华美行宫梅迪亚纳、建于1809年令人震撼的骷髅塔，以及历史悠久的尼什要塞，在沧桑史迹、家族记忆与热情质朴的塞南待客之道之间呈现层次丰盈的城市画卷。",
    "location": "尼什"
  },
  "129": {
    "shortDescription": "一条静谧优雅的中世纪遗产路线，引领您探访鲜为人知的隐世城堡与珍贵古建瑰宝。",
    "longDescription": "专为偏爱宁静与本真体验的旅人而设，这条路线聚焦主流游线之外的古堡与建筑遗产，涵盖峭壁之上的索科城堡遗址以及珍藏世界名画“白衣天使”壁画的米莱舍瓦修道院。幽静山谷远离尘嚣，让旅人在从容时光中真切触碰古老的塞尔维亚历史。",
    "location": "塞尔维亚中部与南部"
  },
  "132": {
    "shortDescription": "塞尔维亚东部由约270座手工石砌酒窖构成的古老村落，可品尝本土普罗库帕茨与塔姆雅尼卡葡萄酒。",
    "longDescription": "建于18至19世纪的拉亚茨石砌酒窖专用于酿酒与陈酿。黄昏时分漫步幽静石巷并走进家族酒窖品酒，宛如步入中世纪时光。",
    "location": "拉亚茨村"
  },
  "136": {
    "shortDescription": "一条精选自驾品酒之旅，走访专注培育格拉沙茨与西拉等本土葡萄品种的精品家族酒庄。",
    "longDescription": "远离大型商业酒庄，走进弗鲁什卡戈拉精品酿酒师的私享品鉴席。探索古老白葡萄品种格拉沙茨的复兴与受益于多瑙河独特微气候的现代混酿，佐以手作面包与乡土冷切拼盘，在落日余晖中漫步葡萄园田埂。",
    "location": "弗鲁什卡戈拉山坡"
  },
  "143": {
    "shortDescription": "一条聚焦贝尔格莱德设计演变的精选城市漫步，从新艺术运动建筑细节一路走读至粗野主义社区与当代画廊。",
    "longDescription": "跳出常规打卡路线，以建筑设计脉络重新读懂贝尔格莱德的城市肌理。精心编排的步履串联起老城典雅的分离派建筑、战后广场的现代主义群落以及充满活力的当代艺术画廊，勾勒出塞尔维亚建筑美学的生动演变史。",
    "location": "贝尔格莱德"
  },
  "144": {
    "shortDescription": "在柔和夜色灯光下欣赏苏博蒂察流光溢彩的新艺术运动建筑杰作，随后以一顿静谧雅致的晚餐为夜晚画上句点。",
    "longDescription": "日落时分，苏博蒂察恢宏的市政厅、犹太会堂与分离派建筑立面在温暖灯光映照下熠熠生辉。漫步其间宛如置身静谧而富有电影感的设计画廊，随后在北方小城优雅的餐厅中小酌本地美酒、细品慢享晚餐，惬意非凡。",
    "location": "苏博蒂察"
  },
  "147": {
    "shortDescription": "以天然高碱性普罗洛姆矿泉水闻名的静谧温泉度假地，搭配古老火山岩崖间的舒缓林间漫步。",
    "longDescription": "普罗洛姆温泉隐匿于塞尔维亚南部拉丹山苍翠山丘之间，以纯净温和的天然矿泉水著称，环境清幽，环绕着林间步道与古朴石砌教堂。结合探访附近奇特的魔鬼城地质石柱奇观，成就一段舒缓身心、亲近自然的慢节奏旅程。",
    "location": "塞尔维亚南部"
  }
}
$zh_ph_payload$::jsonb;

  v_zh_title_refinements CONSTANT JSONB := $zh_title_payload$
{
  "126": {
    "expectedOriginalTitle": "通过人民了解尼斯",
    "newTitle": "从人文故事读懂尼什"
  },
  "132": {
    "expectedOriginalTitle": "石库中的美酒（黄昏时分的拉扎茨皮姆尼采）",
    "newTitle": "石窖中的美酒（黄昏时分的拉亚茨酒窖村）"
  }
}
$zh_title_payload$::jsonb;

  v_sr_mirror_ids CONSTANT TEXT[] := ARRAY['G-09']::TEXT[];
  v_all_target_ids CONSTANT TEXT[] := ARRAY['103','109','113','116','117','125','126','129','132','136','143','144','147','149','150','151','152','153','154','155','156','157','158','159','160','161','162','163','164','F1-01','F1-02','F1-03','F1-04','F1-05','F1-06','F1-07','F1-08','F1-09','F1-10','G-05','G-06','G-08','G-09','G-10','PKG-028']::TEXT[];

  v_null_country_ids TEXT[];
  v_missing_target_ids TEXT[];

  v_rec RECORD;
  v_orig_tr JSONB;
  v_new_tr JSONB;
  v_row_tr_was_null BOOLEAN;

  v_orig_lang_obj JSONB;
  v_lang_obj JSONB;
  v_locale_existed_before BOOLEAN;

  v_field TEXT;
  v_new_val TEXT;
  v_en_src TEXT;
  v_existing_type TEXT;
  v_existing_text TEXT;
  v_field_existed_before BOOLEAN;
  v_should_populate BOOLEAN;
  v_prev_val JSONB;

  v_new_sr_short TEXT;
  v_new_sr_long TEXT;
  v_new_sr_loc TEXT;
  v_col_changed BOOLEAN;

  v_expected_title TEXT;
  v_refined_title TEXT;
  v_mirror_val TEXT;

  v_rows_updated INTEGER := 0;
  v_jsonb_writes INTEGER := 0;
  v_column_writes INTEGER := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(2026121506);

  -- ---------------------------------------------------------------------------
  -- 1. Transactional Precondition Verification (Strict RS Isolation, Fail-Closed)
  -- ---------------------------------------------------------------------------
  SELECT ARRAY_AGG(r.source_id ORDER BY r.source_id)
  INTO v_null_country_ids
  FROM public.recommendations r
  WHERE r.source_id = ANY(v_all_target_ids)
    AND (r.country_code IS NULL OR BTRIM(r.country_code) = '');

  IF COALESCE(array_length(v_null_country_ids, 1), 0) > 0 THEN
    RAISE EXCEPTION
      'WAVE 4 BATCH 4C-1 ABORTED: Target recommendations have NULL or blank country_code (explicit RS required): %',
      v_null_country_ids;
  END IF;

  SELECT ARRAY_AGG(tid ORDER BY tid)
  INTO v_missing_target_ids
  FROM unnest(v_all_target_ids) AS tid
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.recommendations r
    WHERE UPPER(BTRIM(r.country_code)) = 'RS'
      AND r.is_published = TRUE
      AND r.source_id = tid
  );

  IF COALESCE(array_length(v_missing_target_ids, 1), 0) > 0 THEN
    RAISE EXCEPTION
      'WAVE 4 BATCH 4C-1 ABORTED: Missing explicit RS published recommendations: %',
      v_missing_target_ids;
  END IF;

  -- ---------------------------------------------------------------------------
  -- 2. Process all 45 distinct Batch 4C-1 target records under row locks
  -- ---------------------------------------------------------------------------
  FOR v_rec IN
    SELECT
      r.id,
      r.source_id,
      r.title_en,
      r.short_description_en,
      r.long_description_en,
      r.location_en,
      r.title_sr,
      r.short_description_sr,
      r.long_description_sr,
      r.location_sr,
      r.translations
    FROM public.recommendations r
    WHERE UPPER(BTRIM(r.country_code)) = 'RS'
      AND r.is_published = TRUE
      AND r.source_id = ANY(v_all_target_ids)
    ORDER BY r.source_id
    FOR UPDATE
  LOOP
    v_row_tr_was_null := (v_rec.translations IS NULL);
    IF NOT v_row_tr_was_null AND jsonb_typeof(v_rec.translations) <> 'object' THEN
      RAISE EXCEPTION
        'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on public.recommendations.translations (source_id=%, type=%). Expected JSON object.',
        v_rec.source_id, jsonb_typeof(v_rec.translations);
    END IF;

    v_orig_tr := COALESCE(v_rec.translations, '{}'::jsonb);
    v_new_tr := v_orig_tr;

    v_new_sr_short := v_rec.short_description_sr;
    v_new_sr_long := v_rec.long_description_sr;
    v_new_sr_loc := v_rec.location_sr;
    v_col_changed := FALSE;

    -- -------------------------------------------------------------------------
    -- 2A. Missing ZH Core (22 rows × 4 fields) — blank/null/missing-only
    -- -------------------------------------------------------------------------
    IF v_zh_missing_core ? v_rec.source_id THEN
      v_locale_existed_before := (v_orig_tr ? 'zh');
      IF v_locale_existed_before AND jsonb_typeof(v_orig_tr -> 'zh') <> 'object' THEN
        RAISE EXCEPTION
          'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on translations->zh (source_id=%, type=%). Expected JSON object.',
          v_rec.source_id, jsonb_typeof(v_orig_tr -> 'zh');
      END IF;

      v_orig_lang_obj := CASE WHEN v_locale_existed_before THEN v_orig_tr -> 'zh' ELSE '{}'::jsonb END;
      v_lang_obj := CASE WHEN v_new_tr ? 'zh' THEN v_new_tr -> 'zh' ELSE '{}'::jsonb END;

      FOREACH v_field IN ARRAY ARRAY['title', 'shortDescription', 'longDescription', 'location']
      LOOP
        v_new_val := (v_zh_missing_core -> v_rec.source_id) ->> v_field;
        IF BTRIM(COALESCE(v_new_val, '')) = '' THEN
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
              'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on recommendations (source_id=%, locale=zh, field=%, type=%). Refusing to overwrite non-string value.',
              v_rec.source_id, v_field, v_existing_type;
          END IF;
        END IF;

        IF v_should_populate THEN
          v_lang_obj := jsonb_set(v_lang_obj, ARRAY[v_field], to_jsonb(v_new_val), TRUE);

          INSERT INTO public.translation_backfill_wave4_backup_20261215 (
            batch_id, target_table, target_row_id, country_code, locale, target_storage,
            field_path, operation_kind, row_translations_was_null, locale_existed_before,
            field_existed_before, previous_value, promoted_value
          ) VALUES (
            v_batch_id, 'recommendations', v_rec.source_id, 'RS', 'zh', 'jsonb',
            v_field, 'missing_fill', v_row_tr_was_null, v_locale_existed_before,
            v_field_existed_before, v_prev_val, v_new_val
          )
          ON CONFLICT (batch_id, target_table, target_row_id, locale, target_storage, field_path) DO NOTHING;

          v_jsonb_writes := v_jsonb_writes + 1;
        END IF;
      END LOOP;

      IF v_lang_obj IS DISTINCT FROM v_orig_lang_obj THEN
        v_new_tr := jsonb_set(v_new_tr, ARRAY['zh'], v_lang_obj, TRUE);
      END IF;
    END IF;

    -- -------------------------------------------------------------------------
    -- 2B. Missing ZH Location-Only (10 rows: 155..164) — blank/null/missing-only
    -- -------------------------------------------------------------------------
    IF v_zh_missing_loc ? v_rec.source_id THEN
      v_locale_existed_before := (v_orig_tr ? 'zh');
      IF v_locale_existed_before AND jsonb_typeof(v_orig_tr -> 'zh') <> 'object' THEN
        RAISE EXCEPTION
          'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on translations->zh (source_id=%, type=%). Expected JSON object.',
          v_rec.source_id, jsonb_typeof(v_orig_tr -> 'zh');
      END IF;

      v_orig_lang_obj := CASE WHEN v_locale_existed_before THEN v_orig_tr -> 'zh' ELSE '{}'::jsonb END;
      v_lang_obj := CASE WHEN v_new_tr ? 'zh' THEN v_new_tr -> 'zh' ELSE '{}'::jsonb END;

      v_new_val := v_zh_missing_loc ->> v_rec.source_id;
      IF BTRIM(COALESCE(v_new_val, '')) <> '' THEN
        v_field_existed_before := (v_orig_lang_obj ? 'location');
        v_should_populate := FALSE;
        v_prev_val := NULL;

        IF NOT v_field_existed_before THEN
          v_should_populate := TRUE;
        ELSE
          v_existing_type := jsonb_typeof(v_orig_lang_obj -> 'location');
          IF v_existing_type = 'null' THEN
            v_should_populate := TRUE;
            v_prev_val := 'null'::jsonb;
          ELSIF v_existing_type = 'string' THEN
            IF BTRIM(v_orig_lang_obj ->> 'location') = '' THEN
              v_should_populate := TRUE;
              v_prev_val := v_orig_lang_obj -> 'location';
            END IF;
          ELSE
            RAISE EXCEPTION
              'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on recommendations (source_id=%, locale=zh, field=location, type=%). Refusing to overwrite non-string value.',
              v_rec.source_id, v_existing_type;
          END IF;
        END IF;

        IF v_should_populate THEN
          v_lang_obj := jsonb_set(v_lang_obj, ARRAY['location'], to_jsonb(v_new_val), TRUE);

          INSERT INTO public.translation_backfill_wave4_backup_20261215 (
            batch_id, target_table, target_row_id, country_code, locale, target_storage,
            field_path, operation_kind, row_translations_was_null, locale_existed_before,
            field_existed_before, previous_value, promoted_value
          ) VALUES (
            v_batch_id, 'recommendations', v_rec.source_id, 'RS', 'zh', 'jsonb',
            'location', 'missing_fill', v_row_tr_was_null, v_locale_existed_before,
            v_field_existed_before, v_prev_val, v_new_val
          )
          ON CONFLICT (batch_id, target_table, target_row_id, locale, target_storage, field_path) DO NOTHING;

          v_jsonb_writes := v_jsonb_writes + 1;
        END IF;
      END IF;

      IF v_lang_obj IS DISTINCT FROM v_orig_lang_obj THEN
        v_new_tr := jsonb_set(v_new_tr, ARRAY['zh'], v_lang_obj, TRUE);
      END IF;
    END IF;

    -- -------------------------------------------------------------------------
    -- 2C. Confirmed SR English Placeholder Replacements (13 rows: 103..147)
    --     Requires exact audited original-value match against EN source before
    --     replacing populated JSONB or mirrored _sr columns.
    -- -------------------------------------------------------------------------
    IF v_sr_placeholders ? v_rec.source_id THEN
      v_locale_existed_before := (v_orig_tr ? 'sr');
      IF v_locale_existed_before AND jsonb_typeof(v_orig_tr -> 'sr') <> 'object' THEN
        RAISE EXCEPTION
          'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on translations->sr (source_id=%, type=%). Expected JSON object.',
          v_rec.source_id, jsonb_typeof(v_orig_tr -> 'sr');
      END IF;

      v_orig_lang_obj := CASE WHEN v_locale_existed_before THEN v_orig_tr -> 'sr' ELSE '{}'::jsonb END;
      v_lang_obj := CASE WHEN v_new_tr ? 'sr' THEN v_new_tr -> 'sr' ELSE '{}'::jsonb END;

      FOREACH v_field IN ARRAY ARRAY['shortDescription', 'longDescription', 'location']
      LOOP
        IF NOT ((v_sr_placeholders -> v_rec.source_id) ? v_field) THEN
          CONTINUE;
        END IF;

        v_new_val := (v_sr_placeholders -> v_rec.source_id) ->> v_field;
        v_en_src := CASE v_field
          WHEN 'shortDescription' THEN NULLIF(BTRIM(COALESCE(v_rec.short_description_en, v_orig_tr -> 'en' ->> 'shortDescription', '')), '')
          WHEN 'longDescription'  THEN NULLIF(BTRIM(COALESCE(v_rec.long_description_en,  v_orig_tr -> 'en' ->> 'longDescription',  '')), '')
          WHEN 'location'         THEN NULLIF(BTRIM(COALESCE(v_rec.location_en,          v_orig_tr -> 'en' ->> 'location',         '')), '')
        END;

        IF v_en_src IS NULL OR BTRIM(COALESCE(v_new_val, '')) = '' THEN
          CONTINUE;
        END IF;

        -- 2C-i. JSONB translations->'sr'->>field (exact audited EN match required)
        IF v_orig_lang_obj ? v_field THEN
          v_existing_type := jsonb_typeof(v_orig_lang_obj -> v_field);
          IF v_existing_type NOT IN ('string', 'null') THEN
            RAISE EXCEPTION
              'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on recommendations (source_id=%, locale=sr, field=%, type=%).',
              v_rec.source_id, v_field, v_existing_type;
          END IF;

          IF v_existing_type = 'string'
             AND LOWER(BTRIM(v_orig_lang_obj ->> v_field)) = LOWER(v_en_src) THEN
            v_lang_obj := jsonb_set(v_lang_obj, ARRAY[v_field], to_jsonb(v_new_val), TRUE);

            INSERT INTO public.translation_backfill_wave4_backup_20261215 (
              batch_id, target_table, target_row_id, country_code, locale, target_storage,
              field_path, operation_kind, row_translations_was_null, locale_existed_before,
              field_existed_before, previous_value, promoted_value
            ) VALUES (
              v_batch_id, 'recommendations', v_rec.source_id, 'RS', 'sr', 'jsonb',
              v_field, 'placeholder_replace', v_row_tr_was_null, v_locale_existed_before,
              TRUE, v_orig_lang_obj -> v_field, v_new_val
            )
            ON CONFLICT (batch_id, target_table, target_row_id, locale, target_storage, field_path) DO NOTHING;

            v_jsonb_writes := v_jsonb_writes + 1;
          END IF;
        END IF;

        -- 2C-ii. Mirrored top-level _sr column (exact audited EN match required)
        v_existing_text := CASE v_field
          WHEN 'shortDescription' THEN v_rec.short_description_sr
          WHEN 'longDescription'  THEN v_rec.long_description_sr
          WHEN 'location'         THEN v_rec.location_sr
        END;

        IF v_existing_text IS NOT NULL
           AND LOWER(BTRIM(v_existing_text)) = LOWER(v_en_src) THEN
          IF v_field = 'shortDescription' THEN
            v_new_sr_short := v_new_val;
          ELSIF v_field = 'longDescription' THEN
            v_new_sr_long := v_new_val;
          ELSIF v_field = 'location' THEN
            v_new_sr_loc := v_new_val;
          END IF;
          v_col_changed := TRUE;

          INSERT INTO public.translation_backfill_wave4_backup_20261215 (
            batch_id, target_table, target_row_id, country_code, locale, target_storage,
            field_path, operation_kind, row_translations_was_null, locale_existed_before,
            field_existed_before, previous_value, promoted_value
          ) VALUES (
            v_batch_id, 'recommendations', v_rec.source_id, 'RS', 'sr', 'column',
            CASE v_field
              WHEN 'shortDescription' THEN 'short_description_sr'
              WHEN 'longDescription'  THEN 'long_description_sr'
              WHEN 'location'         THEN 'location_sr'
            END,
            'placeholder_replace', FALSE, TRUE,
            TRUE, to_jsonb(v_existing_text), v_new_val
          )
          ON CONFLICT (batch_id, target_table, target_row_id, locale, target_storage, field_path) DO NOTHING;

          v_column_writes := v_column_writes + 1;
        END IF;
      END LOOP;

      IF v_lang_obj IS DISTINCT FROM v_orig_lang_obj THEN
        v_new_tr := jsonb_set(v_new_tr, ARRAY['sr'], v_lang_obj, TRUE);
      END IF;
    END IF;

    -- -------------------------------------------------------------------------
    -- 2D. Confirmed ZH English Placeholder Replacements (13 rows: 103..147)
    --     Requires exact audited original-value match against EN source.
    -- -------------------------------------------------------------------------
    IF v_zh_placeholders ? v_rec.source_id THEN
      v_locale_existed_before := (v_orig_tr ? 'zh');
      IF v_locale_existed_before AND jsonb_typeof(v_orig_tr -> 'zh') <> 'object' THEN
        RAISE EXCEPTION
          'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on translations->zh (source_id=%, type=%). Expected JSON object.',
          v_rec.source_id, jsonb_typeof(v_orig_tr -> 'zh');
      END IF;

      v_orig_lang_obj := CASE WHEN v_locale_existed_before THEN v_orig_tr -> 'zh' ELSE '{}'::jsonb END;
      v_lang_obj := CASE WHEN v_new_tr ? 'zh' THEN v_new_tr -> 'zh' ELSE '{}'::jsonb END;

      FOREACH v_field IN ARRAY ARRAY['shortDescription', 'longDescription', 'location']
      LOOP
        IF NOT ((v_zh_placeholders -> v_rec.source_id) ? v_field) THEN
          CONTINUE;
        END IF;

        v_new_val := (v_zh_placeholders -> v_rec.source_id) ->> v_field;
        v_en_src := CASE v_field
          WHEN 'shortDescription' THEN NULLIF(BTRIM(COALESCE(v_rec.short_description_en, v_orig_tr -> 'en' ->> 'shortDescription', '')), '')
          WHEN 'longDescription'  THEN NULLIF(BTRIM(COALESCE(v_rec.long_description_en,  v_orig_tr -> 'en' ->> 'longDescription',  '')), '')
          WHEN 'location'         THEN NULLIF(BTRIM(COALESCE(v_rec.location_en,          v_orig_tr -> 'en' ->> 'location',         '')), '')
        END;

        IF v_en_src IS NULL OR BTRIM(COALESCE(v_new_val, '')) = '' THEN
          CONTINUE;
        END IF;

        IF v_orig_lang_obj ? v_field THEN
          v_existing_type := jsonb_typeof(v_orig_lang_obj -> v_field);
          IF v_existing_type NOT IN ('string', 'null') THEN
            RAISE EXCEPTION
              'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on recommendations (source_id=%, locale=zh, field=%, type=%).',
              v_rec.source_id, v_field, v_existing_type;
          END IF;

          IF v_existing_type = 'string'
             AND LOWER(BTRIM(v_orig_lang_obj ->> v_field)) = LOWER(v_en_src) THEN
            v_lang_obj := jsonb_set(v_lang_obj, ARRAY[v_field], to_jsonb(v_new_val), TRUE);

            INSERT INTO public.translation_backfill_wave4_backup_20261215 (
              batch_id, target_table, target_row_id, country_code, locale, target_storage,
              field_path, operation_kind, row_translations_was_null, locale_existed_before,
              field_existed_before, previous_value, promoted_value
            ) VALUES (
              v_batch_id, 'recommendations', v_rec.source_id, 'RS', 'zh', 'jsonb',
              v_field, 'placeholder_replace', v_row_tr_was_null, v_locale_existed_before,
              TRUE, v_orig_lang_obj -> v_field, v_new_val
            )
            ON CONFLICT (batch_id, target_table, target_row_id, locale, target_storage, field_path) DO NOTHING;

            v_jsonb_writes := v_jsonb_writes + 1;
          END IF;
        END IF;
      END LOOP;

      IF v_lang_obj IS DISTINCT FROM (CASE WHEN v_new_tr ? 'zh' THEN v_new_tr -> 'zh' ELSE '{}'::jsonb END) THEN
        v_new_tr := jsonb_set(v_new_tr, ARRAY['zh'], v_lang_obj, TRUE);
      END IF;
    END IF;

    -- -------------------------------------------------------------------------
    -- 2E. Explicitly Authorized ZH Title Refinements (126 & 132 ONLY)
    --     Requires exact audited original ZH title match before updating.
    -- -------------------------------------------------------------------------
    IF v_zh_title_refinements ? v_rec.source_id THEN
      v_locale_existed_before := (v_orig_tr ? 'zh');
      IF v_locale_existed_before AND jsonb_typeof(v_orig_tr -> 'zh') <> 'object' THEN
        RAISE EXCEPTION
          'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on translations->zh (source_id=%, type=%). Expected JSON object.',
          v_rec.source_id, jsonb_typeof(v_orig_tr -> 'zh');
      END IF;

      v_orig_lang_obj := CASE WHEN v_locale_existed_before THEN v_orig_tr -> 'zh' ELSE '{}'::jsonb END;
      v_lang_obj := CASE WHEN v_new_tr ? 'zh' THEN v_new_tr -> 'zh' ELSE '{}'::jsonb END;

      v_expected_title := (v_zh_title_refinements -> v_rec.source_id) ->> 'expectedOriginalTitle';
      v_refined_title := (v_zh_title_refinements -> v_rec.source_id) ->> 'newTitle';

      IF (v_orig_lang_obj ? 'title') THEN
        v_existing_type := jsonb_typeof(v_orig_lang_obj -> 'title');
        IF v_existing_type NOT IN ('string', 'null') THEN
          RAISE EXCEPTION
            'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on recommendations (source_id=%, locale=zh, field=title, type=%).',
            v_rec.source_id, v_existing_type;
        END IF;

        IF v_existing_type = 'string'
           AND BTRIM(v_orig_lang_obj ->> 'title') = v_expected_title THEN
          v_lang_obj := jsonb_set(v_lang_obj, ARRAY['title'], to_jsonb(v_refined_title), TRUE);
          v_new_tr := jsonb_set(v_new_tr, ARRAY['zh'], v_lang_obj, TRUE);

          INSERT INTO public.translation_backfill_wave4_backup_20261215 (
            batch_id, target_table, target_row_id, country_code, locale, target_storage,
            field_path, operation_kind, row_translations_was_null, locale_existed_before,
            field_existed_before, previous_value, promoted_value
          ) VALUES (
            v_batch_id, 'recommendations', v_rec.source_id, 'RS', 'zh', 'jsonb',
            'title', 'title_refine', v_row_tr_was_null, v_locale_existed_before,
            TRUE, v_orig_lang_obj -> 'title', v_refined_title
          )
          ON CONFLICT (batch_id, target_table, target_row_id, locale, target_storage, field_path) DO NOTHING;

          v_jsonb_writes := v_jsonb_writes + 1;
        END IF;
      END IF;
    END IF;

    -- -------------------------------------------------------------------------
    -- 2F. G-09 SR JSONB Mirror Sync (from authoritative live _sr columns)
    --     Blank/null/missing-only; never alters top-level _sr source columns.
    -- -------------------------------------------------------------------------
    IF v_rec.source_id = ANY(v_sr_mirror_ids) THEN
      v_locale_existed_before := (v_orig_tr ? 'sr');
      IF v_locale_existed_before AND jsonb_typeof(v_orig_tr -> 'sr') <> 'object' THEN
        RAISE EXCEPTION
          'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on translations->sr (source_id=%, type=%). Expected JSON object.',
          v_rec.source_id, jsonb_typeof(v_orig_tr -> 'sr');
      END IF;

      v_orig_lang_obj := CASE WHEN v_locale_existed_before THEN v_orig_tr -> 'sr' ELSE '{}'::jsonb END;
      v_lang_obj := CASE WHEN v_new_tr ? 'sr' THEN v_new_tr -> 'sr' ELSE '{}'::jsonb END;

      FOREACH v_field IN ARRAY ARRAY['title', 'shortDescription', 'longDescription', 'location']
      LOOP
        v_mirror_val := CASE v_field
          WHEN 'title'            THEN v_rec.title_sr
          WHEN 'shortDescription' THEN v_rec.short_description_sr
          WHEN 'longDescription'  THEN v_rec.long_description_sr
          WHEN 'location'         THEN v_rec.location_sr
        END;

        IF BTRIM(COALESCE(v_mirror_val, '')) = '' THEN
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
              'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on recommendations (source_id=%, locale=sr, field=%, type=%).',
              v_rec.source_id, v_field, v_existing_type;
          END IF;
        END IF;

        IF v_should_populate THEN
          v_lang_obj := jsonb_set(v_lang_obj, ARRAY[v_field], to_jsonb(v_mirror_val), TRUE);

          INSERT INTO public.translation_backfill_wave4_backup_20261215 (
            batch_id, target_table, target_row_id, country_code, locale, target_storage,
            field_path, operation_kind, row_translations_was_null, locale_existed_before,
            field_existed_before, previous_value, promoted_value
          ) VALUES (
            v_batch_id, 'recommendations', v_rec.source_id, 'RS', 'sr', 'jsonb',
            v_field, 'sr_mirror_sync', v_row_tr_was_null, v_locale_existed_before,
            v_field_existed_before, v_prev_val, v_mirror_val
          )
          ON CONFLICT (batch_id, target_table, target_row_id, locale, target_storage, field_path) DO NOTHING;

          v_jsonb_writes := v_jsonb_writes + 1;
        END IF;
      END LOOP;

      IF v_lang_obj IS DISTINCT FROM (CASE WHEN v_new_tr ? 'sr' THEN v_new_tr -> 'sr' ELSE '{}'::jsonb END) THEN
        v_new_tr := jsonb_set(v_new_tr, ARRAY['sr'], v_lang_obj, TRUE);
      END IF;
    END IF;

    -- -------------------------------------------------------------------------
    -- 2G. Single Atomic Row Update (ONLY when translations or mirrored _sr cols changed)
    -- -------------------------------------------------------------------------
    IF (v_new_tr IS DISTINCT FROM v_orig_tr) OR v_col_changed THEN
      UPDATE public.recommendations
      SET
        translations = v_new_tr,
        short_description_sr = v_new_sr_short,
        long_description_sr = v_new_sr_long,
        location_sr = v_new_sr_loc
      WHERE id = v_rec.id
        AND UPPER(BTRIM(country_code)) = 'RS'
        AND is_published = TRUE;

      v_rows_updated := v_rows_updated + 1;
    END IF;
  END LOOP;

  RAISE NOTICE
    'IDEMO Wave 4 Batch 4C-1 complete: rows_updated=%, jsonb_writes=%, column_writes=%, total_physical_writes=%',
    v_rows_updated, v_jsonb_writes, v_column_writes, (v_jsonb_writes + v_column_writes);
END;
$wave4_4c1_forward$;

COMMIT;
