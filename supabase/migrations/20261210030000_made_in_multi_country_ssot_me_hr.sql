-- ============================================================================
-- IDEMO MULTI-COUNTRY ARTISAN HERITAGE SSOT — MADE IN MONTENEGRO & CROATIA
-- Migration: 20261210030000_made_in_multi_country_ssot_me_hr.sql
-- Governance: Principles 30, 36, 38, 39, 40
-- Notes:
--   - Additive, idempotent migration extending public.made_in_serbia_producers
--     and public.made_in_serbia_products with country_code (default RS).
--   - Preserves all existing IDEMO Serbia (RS) rows untouched.
--   - Seeds 5 Made in Montenegro (ME) + 5 Made in Croatia (HR) canonical
--     regional craft traditions with full 6-language translations and
--     bidirectional recommendation cross-links.
-- ============================================================================

BEGIN;

-- 1. Additive country_code column on producer & product SSOT tables (existing Serbia rows = RS)
ALTER TABLE public.made_in_serbia_producers
  ADD COLUMN IF NOT EXISTS country_code VARCHAR(8) NOT NULL DEFAULT 'RS' REFERENCES public.countries(code) ON UPDATE CASCADE;
ALTER TABLE public.made_in_serbia_products
  ADD COLUMN IF NOT EXISTS country_code VARCHAR(8) NOT NULL DEFAULT 'RS' REFERENCES public.countries(code) ON UPDATE CASCADE,
  ADD COLUMN IF NOT EXISTS regional_signature BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_made_in_serbia_producers_country_code ON public.made_in_serbia_producers (country_code);
CREATE INDEX IF NOT EXISTS idx_made_in_serbia_products_country_code ON public.made_in_serbia_products (country_code);

-- 2. Expand origin_region_code check constraint additively to support RS + ME + HR regions
DO $$
DECLARE
  cname TEXT;
BEGIN
  FOR cname IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.made_in_serbia_producers'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%origin_region_code%'
  LOOP
    EXECUTE format('ALTER TABLE public.made_in_serbia_producers DROP CONSTRAINT %I', cname);
  END LOOP;
END $$;

ALTER TABLE public.made_in_serbia_producers
  ADD CONSTRAINT made_in_serbia_producers_origin_region_code_check CHECK (
    origin_region_code IN (
      'vojvodina', 'west_serbia', 'belgrade', 'sumadija', 'east_serbia', 'south_serbia',
      'boka_kotor', 'budva_coast', 'lovcen_cetinje', 'durmitor_north', 'skadar_podgorica', 'ulcinj_bar',
      'dubrovnik_south', 'split_dalmatia', 'istria_rovinj', 'zagreb_continental', 'kvarner_opatija', 'zadar_plitvice'
    )
  );

-- 3. Seed 5 Montenegro (ME) + 5 Croatia (HR) editorial origin producers (maker_verified = FALSE)
INSERT INTO public.made_in_serbia_producers (
  slug, country_code, maker_name, maker_verified, origin_locality, origin_service_area_id, origin_region_code, publication_status
) VALUES
  (
    'origin-mim-crmnica-vranac',
    'ME',
    NULL,
    FALSE,
    'Crmnica & Virpazar',
    (SELECT id FROM public.service_areas WHERE name_en = 'Skadar Lake & Podgorica' AND country_code = 'ME' LIMIT 1),
    'skadar_podgorica',
    'published'
  ),
  (
    'origin-mim-njegusi-prsut',
    'ME',
    NULL,
    FALSE,
    'Njeguši',
    (SELECT id FROM public.service_areas WHERE name_en = 'Lovćen & Cetinje' AND country_code = 'ME' LIMIT 1),
    'lovcen_cetinje',
    'published'
  ),
  (
    'origin-mim-bar-olive-oil',
    'ME',
    NULL,
    FALSE,
    'Stari Bar & Valdanos',
    (SELECT id FROM public.service_areas WHERE name_en = 'Ulcinj & Bar Coast' AND country_code = 'ME' LIMIT 1),
    'ulcinj_bar',
    'published'
  ),
  (
    'origin-mim-durmitor-skorup',
    'ME',
    NULL,
    FALSE,
    'Žabljak & Kolašin',
    (SELECT id FROM public.service_areas WHERE name_en = 'Durmitor & Tara North' AND country_code = 'ME' LIMIT 1),
    'durmitor_north',
    'published'
  ),
  (
    'origin-mim-dobrota-lace',
    'ME',
    NULL,
    FALSE,
    'Dobrota & Perast',
    (SELECT id FROM public.service_areas WHERE name_en = 'Boka Bay & Kotor' AND country_code = 'ME' LIMIT 1),
    'boka_kotor',
    'published'
  ),
  (
    'origin-mic-pag-cheese',
    'HR',
    NULL,
    FALSE,
    'Kolan & Island of Pag',
    (SELECT id FROM public.service_areas WHERE name_en = 'Zadar & Plitvice Lakes' AND country_code = 'HR' LIMIT 1),
    'zadar_plitvice',
    'published'
  ),
  (
    'origin-mic-istria-truffle-oil',
    'HR',
    NULL,
    FALSE,
    'Motovun, Buzet & Vodnjan',
    (SELECT id FROM public.service_areas WHERE name_en = 'Istria' AND country_code = 'HR' LIMIT 1),
    'istria_rovinj',
    'published'
  ),
  (
    'origin-mic-peljesac-dingac',
    'HR',
    NULL,
    FALSE,
    'Potomje & Dingač, Pelješac',
    (SELECT id FROM public.service_areas WHERE name_en = 'Dubrovnik & South Dalmatia' AND country_code = 'HR' LIMIT 1),
    'dubrovnik_south',
    'published'
  ),
  (
    'origin-mic-brac-stone',
    'HR',
    NULL,
    FALSE,
    'Pučišća & Škrip, Island of Brač',
    (SELECT id FROM public.service_areas WHERE name_en = 'Split & Central Islands' AND country_code = 'HR' LIMIT 1),
    'split_dalmatia',
    'published'
  ),
  (
    'origin-mic-pag-lace-licitar',
    'HR',
    NULL,
    FALSE,
    'Zagreb, Lepoglava & Pag',
    (SELECT id FROM public.service_areas WHERE name_en = 'Zagreb & Zagorje' AND country_code = 'HR' LIMIT 1),
    'zagreb_continental',
    'published'
  )
ON CONFLICT (slug) DO UPDATE SET
  country_code = EXCLUDED.country_code,
  origin_locality = EXCLUDED.origin_locality,
  origin_service_area_id = COALESCE(EXCLUDED.origin_service_area_id, public.made_in_serbia_producers.origin_service_area_id),
  origin_region_code = EXCLUDED.origin_region_code,
  updated_at = NOW();

-- 4. Seed 5 Montenegro (ME) + 5 Croatia (HR) canonical artisan products with 6-language translations
INSERT INTO public.made_in_serbia_products (
  producer_id, country_code, slug, product_name_en, editorial_lead_en, editorial_story_en,
  translations, hero_image_path, hero_alt_en, travel_guidance, planner_stop_duration_mins,
  primary_recommendation_id, regional_signature, publication_status
) VALUES
  (
    (SELECT id FROM public.made_in_serbia_producers WHERE slug = 'origin-mim-crmnica-vranac' LIMIT 1),
    'ME',
    'mim-crmnica-vranac',
    'Crmnica Vranac wine',
    'Montenegro’s flagship autochthonous red grape, grown on sun-baked limestone terraces above Lake Skadar.',
    'Vranac — literally meaning "black stallion" — is an ancient grape variety native to Montenegro’s Crmnica valley between the Adriatic coast and Lake Skadar. Family stone cellars in hillside villages around Virpazar ferment deep ruby-garnet wines rich in wild blackberry, sour cherry, and subtle karst minerality, poured alongside smoked carp and aged sheep cheese for centuries.',
    '{"en":{"productName":"Crmnica Vranac wine","originPlace":"Crmnica & Virpazar","originRegionLabel":"Skadar Lake & Podgorica","editorialLead":"Montenegro’s flagship autochthonous red grape, grown on sun-baked limestone terraces above Lake Skadar.","editorialStory":"Vranac — literally meaning \"black stallion\" — is an ancient grape variety native to Montenegro’s Crmnica valley between the Adriatic coast and Lake Skadar. Family stone cellars in hillside villages around Virpazar ferment deep ruby-garnet wines rich in wild blackberry, sour cherry, and subtle karst minerality, poured alongside smoked carp and aged sheep cheese for centuries.","primaryLinkLabel":"Explore Crmnica Wine Cellars"},"sr":{"productName":"Crmnički vranac","originPlace":"Crmnica i Virpazar","originRegionLabel":"Skadarsko jezero i Podgorica","editorialLead":"Autohtona crnogorska sorta grožđa sa osunčanih krečnjačkih terasa iznad Skadarskog jezera.","editorialStory":"Vranac je drevna autohtona sorta nastala u Crmnici, dolini između Jadranskog mora i Skadarskog jezera. Porodični kameni podrumi oko Virpazara generacijama njeguju duboko rubin-crvena vina sa notama divlje kupine, višnje i krške mineralnosti.","primaryLinkLabel":"Istraži vinarije Crmnice"},"es":{"productName":"Vino Vranac de Crmnica","originPlace":"Crmnica y Virpazar","originRegionLabel":"Lago Skadar y Podgorica","editorialLead":"La uva tinta autóctona emblemática de Montenegro, cultivada en terrazas calizas sobre el lago Skadar.","editorialStory":"Vranac es una variedad milenaria originaria del valle de Crmnica, entre el Adriático y el lago Skadar. Las bodegas familiares de piedra elaboran tintos intensos de mora silvestre, guinda y mineralidad kárstica.","primaryLinkLabel":"Explorar bodegas de Crmnica"},"de":{"productName":"Crmnica-Vranac-Wein","originPlace":"Crmnica & Virpazar","originRegionLabel":"Skadarsee & Podgorica","editorialLead":"Montenegros autochthone rote Leittraube von sonnenverwöhnten Kalksteinterrassen über dem Skadarsee.","editorialStory":"Vranac ist eine alte, im Tal von Crmnica zwischen Adria und Skadarsee beheimatete Rebsorte. Familiengeführte Steinkeller rund um Virpazar keltern tief rubinrote Weine mit Noten von wilden Brombeeren und Karstmineralität.","primaryLinkLabel":"Weinkeller in Crmnica entdecken"},"ru":{"productName":"Црмницкое вино Вранац","originPlace":"Црмница и Вирпазар","originRegionLabel":"Скадарское озеро и Подгорица","editorialLead":"Главный автохтонный красный сорт Черногории с известняковых террас над Скадарским озером.","editorialStory":"Вранац — древний сорт винограда родом из долины Црмница между Адриатикой и Скадарским озером. Семейные каменные погреба вокруг Вирпазара создают насыщенные рубиновые вина с нотами дикой ежевики и карстовой минеральности.","primaryLinkLabel":"Открыть винодельни Црмницы"},"zh":{"productName":"茨尔姆尼察弗拉纳茨红酒","originPlace":"茨尔姆尼察与维尔帕扎尔","originRegionLabel":"斯库台湖与波德戈里察","editorialLead":"黑山最具代表性的本土红葡萄品种，生长于斯库台湖畔向阳的石灰岩梯田。","editorialStory":"弗拉纳茨（Vranac）原产于亚得里亚海与斯库台湖之间的茨尔姆尼察山谷。维尔帕扎尔周边的家族石窖世代酿造色泽深邃、带有野生黑莓、酸樱桃与喀斯特矿物质气息的干红佳酿。","primaryLinkLabel":"探索茨尔姆尼察酒窖"}}'::jsonb,
    '/media/made-in-montenegro/crmnica_vranac_cellar.jpg',
    'A crystal glass of deep ruby Crmnica Vranac red wine on an aged oak barrel beside dark grapes inside a historic Montenegrin stone wine cellar',
    '[{"id":"tg-me-vranac-liquids","kind":"airline_liquids","verifiedSource":"Standard ICAO / EU & Montenegrin airport cabin liquid security rules (100 ml limit)","text":{"en":"Airport security limits liquids in cabin baggage to 100 ml containers. Pack full-size Vranac bottles (750 ml) securely padded in checked luggage unless bought post-security.","sr":"Aerodromska pravila ograničavaju tečnosti u ručnom prtljagu na 100 ml. Cele boce vranca (750 ml) pažljivo zapakujte u predati prtljag, osim ako nijesu kupljene u bescarinskoj zoni.","es":"La normativa aeroportuaria limita los líquidos en cabina a 100 ml. Empaque las botellas de Vranac (750 ml) protegidas en el equipaje facturado.","de":"Flughafenregeln begrenzen Flüssigkeiten im Handgepäck auf 100 ml. Verpacken Sie ganze Vranac-Flaschen (750 ml) sicher im Aufgabegepäck.","ru":"Правила авиабезопасности ограничивают жидкости в ручной клади до 100 мл. Полные бутылки Вранца (750 мл) следует перевозить в сдаваемом багаже.","zh":"机场安检规定随身行李液体单瓶不得超过 100 毫升。整瓶弗拉纳茨葡萄酒（750 毫升）请妥善包裹后放入托运行李。"}}]'::jsonb,
    45,
    (SELECT id FROM public.recommendations WHERE source_id = 'me-skadar-02' AND country_code = 'ME' LIMIT 1),
    TRUE,
    'published'
  ),
  (
    (SELECT id FROM public.made_in_serbia_producers WHERE slug = 'origin-mim-njegusi-prsut' LIMIT 1),
    'ME',
    'mim-njegusi-prsut',
    'Njeguški pršut',
    'Protected Geographical Indication prosciutto cured where warm Adriatic sea breezes meet crisp Lovćen mountain air.',
    'Set at roughly 900 metres on the karst plateau between Kotor and Cetinje, the village of Njeguši owes its prized cured ham to a rare microclimate. Whole hams are dry-salted with sea salt, pressed, gently cold-smoked over beechwood, and air-dried for months in stone smokehouses (sušare), traditionally sliced paper-thin alongside aged Njeguši cheese and warm bread.',
    '{"en":{"productName":"Njeguški pršut","originPlace":"Njeguši","originRegionLabel":"Lovćen & Cetinje","editorialLead":"Protected Geographical Indication prosciutto cured where warm Adriatic sea breezes meet crisp Lovćen mountain air.","editorialStory":"Set at roughly 900 metres on the karst plateau between Kotor and Cetinje, the village of Njeguši owes its prized cured ham to a rare microclimate. Whole hams are dry-salted with sea salt, pressed, gently cold-smoked over beechwood, and air-dried for months in stone smokehouses (sušare), traditionally sliced paper-thin alongside aged Njeguši cheese and warm bread.","primaryLinkLabel":"Explore Njeguši Smokehouse"},"sr":{"productName":"Njeguški pršut","originPlace":"Njeguši","originRegionLabel":"Lovćen i Cetinje","editorialLead":"Zaštićena geografska oznaka nastala na spoju toplog jadranskog povjetarca i oštrog lovćenskog vazduha.","editorialStory":"Na oko 900 metara nadmorske visine između Kotora i Cetinja, selo Njeguši čuva jedinstvenu mikroklimu za sušenje pršuta. Butovi se sole morskom solju, presuju, lagano dime na bukovom drvetu i mjesecima zriju u kamenim sušarama.","primaryLinkLabel":"Istraži njeguške sušare"},"es":{"productName":"Pršut de Njeguši","originPlace":"Njeguši","originRegionLabel":"Lovćen y Cetinje","editorialLead":"Jamón curado con Indicación Geográfica Protegida donde se encuentran la brisa adriática y el aire del monte Lovćen.","editorialStory":"A unos 900 metros de altitud entre Kotor y Cetinje, Njeguši ofrece un microclima único. Los jamones se salan con sal marina, se ahúman suavemente con madera de haya y se curan durante meses en ahumaderos de piedra.","primaryLinkLabel":"Explorar Njeguši"},"de":{"productName":"Njeguški Pršut","originPlace":"Njeguši","originRegionLabel":"Lovćen & Cetinje","editorialLead":"Geschützter Rohschinken, gereift dort, wo warme Adriabrise auf kühle Lovćen-Bergluft trifft.","editorialStory":"Auf rund 900 Metern Höhe zwischen Kotor und Cetinje bietet Njeguši ein einzigartiges Mikroklima. Ganze Schinken werden mit Meersalz trocken gesalzen, sanft über Buchenholz geräuchert und monatelang in steinernen Räucherkammern luftgetrocknet.","primaryLinkLabel":"Njeguši entdecken"},"ru":{"productName":"Негушский пршут","originPlace":"Негуши","originRegionLabel":"Ловчен и Цетине","editorialLead":"Копчёный окорок с защищённым географическим указанием на стыке морского бриза Адриатики и горного воздуха Ловчена.","editorialStory":"На высоте около 900 метров между Котором и Цетине деревня Негуши славится уникальным микроклиматом. Окорока солят морской солью, медленно коптят на буковых дровах и выдерживают месяцами в каменных коптильнях.","primaryLinkLabel":"Открыть Негуши"},"zh":{"productName":"涅古什熏火腿","originPlace":"涅古什村","originRegionLabel":"洛夫琴与采蒂涅","editorialLead":"受地理标志保护的传统火腿，在亚得里亚海微风与洛夫琴山间冷空气交汇处自然风干。","editorialStory":"位于科托尔与采蒂涅之间海拔约 900 米的涅古什村拥有独特微气候。火腿经海盐干腌、山毛榉木慢熏并在石屋中风干数月，传统吃法是切薄片配当地奶酪与温热农家面包。","primaryLinkLabel":"探索涅古什熏制坊"}}'::jsonb,
    '/media/made-in-montenegro/njegusi_prsut_smokehouse.jpg',
    'Thinly sliced smoked Njeguški pršut prosciutto with aged sheep cheese and country bread on an olive-wood board inside a stone Montenegrin smokehouse',
    '[{"id":"tg-me-prsut-customs","kind":"customs_prohibition","verifiedSource":"EU Commission Regulation (EU) 2019/2122 & UK/US personal import rules for meat & dairy from non-EU countries","text":{"en":"Important customs rule: travelers entering the EU, UK, US, Canada, or Australia from Montenegro generally cannot bring cured meat or dairy products in personal luggage. Enjoy Njeguški pršut fresh during your stay.","sr":"Važno carinsko pravilo: pri ulasku u EU, Veliku Britaniju, SAD, Kanadu ili Australiju iz Crne Gore nije dozvoljen unos suhomesnatih i mliječnih proizvoda u ličnom prtljagu. Najbolje je uživati u pršutu tokom boravka.","es":"Norma aduanera importante: al entrar en la UE, Reino Unido, EE. UU. o Canadá desde Montenegro, por lo general no se permite llevar embutidos ni lácteos en el equipaje personal.","de":"Wichtiger Zollhinweis: Bei der Einreise aus Montenegro in die EU, das Vereinigte Königreich oder die USA ist die Mitnahme von Fleisch- und Milchprodukten im Reisegepäck in der Regel verboten.","ru":"Важное таможенное правило: при въезде в ЕС, Великобританию, США или Канаду из Черногории ввоз мясных и молочных продуктов в личном багаже, как правило, запрещён.","zh":"重要海关提示：从黑山入境欧盟、英国、美国、加拿大或澳大利亚时，个人行李通常禁止携带肉类及乳制品。建议在旅途中现场品尝。"}}]'::jsonb,
    40,
    (SELECT id FROM public.recommendations WHERE source_id = 'me-lovcen-03' AND country_code = 'ME' LIMIT 1),
    TRUE,
    'published'
  ),
  (
    (SELECT id FROM public.made_in_serbia_producers WHERE slug = 'origin-mim-bar-olive-oil' LIMIT 1),
    'ME',
    'mim-bar-olive-oil',
    'Stari Bar Žutica olive oil',
    'Cold-pressed extra-virgin olive oil from ancient indigenous Žutica groves stretching from Stari Bar to Valdanos.',
    'Around Stari Bar — home to the 2,200-year-old Stara Maslina — and down the coastal hills of Valdanos, Montenegrin families tend over 100,000 gnarled olive trees dominated by the native Žutica cultivar. Hand-picked in autumn and cold-pressed within hours, the oil pours bright golden-green with notes of green almond, Mediterranean herbs, and a clean peppery finish.',
    '{"en":{"productName":"Stari Bar Žutica olive oil","originPlace":"Stari Bar & Valdanos","originRegionLabel":"Ulcinj & Bar Coast","editorialLead":"Cold-pressed extra-virgin olive oil from ancient indigenous Žutica groves stretching from Stari Bar to Valdanos.","editorialStory":"Around Stari Bar — home to the 2,200-year-old Stara Maslina — and down the coastal hills of Valdanos, Montenegrin families tend over 100,000 gnarled olive trees dominated by the native Žutica cultivar. Hand-picked in autumn and cold-pressed within hours, the oil pours bright golden-green with notes of green almond, Mediterranean herbs, and a clean peppery finish.","primaryLinkLabel":"Explore Stari Bar & Old Olive Tree"},"sr":{"productName":"Barsko maslinovo ulje (Žutica)","originPlace":"Stari Bar i Valdanos","originRegionLabel":"Ulcinjska i barska obala","editorialLead":"Hladno cijeđeno ekstra djevičansko ulje iz drevnih maslinjaka autohtone sorte žutica od Starog Bara do Valdanosa.","editorialStory":"Oko Starog Bara, doma Stare masline stare preko 2.200 godina, i u uvali Valdanos, porodice njeguju više od stotinu hiljada stabala autohtone žutice. Ručno ubrano u jesen i hladno cijeđeno istog dana, ulje odlikuju zlatno-zelena boja, note zelenog badema i čist, blago pikantan završetak.","primaryLinkLabel":"Istraži Stari Bar i Staru maslinu"},"es":{"productName":"Aceite de oliva Žutica de Stari Bar","originPlace":"Stari Bar y Valdanos","originRegionLabel":"Costa de Ulcinj y Bar","editorialLead":"Aceite virgen extra prensado en frío de olivares milenarios autóctonos Žutica entre Stari Bar y Valdanos.","editorialStory":"En torno a Stari Bar — hogar del olivo de 2.200 años — y las colinas de Valdanos, las familias cultivan la variedad autóctona Žutica. Cosechado a mano en otoño, ofrece aromas de almendra verde y un final limpio y ligeramente picante.","primaryLinkLabel":"Explorar Stari Bar"},"de":{"productName":"Žutica-Olivenöl aus Stari Bar","originPlace":"Stari Bar & Valdanos","originRegionLabel":"Küste von Ulcinj & Bar","editorialLead":"Kaltgepresstes natives Olivenöl extra aus uralten autochthonen Žutica-Hainen zwischen Stari Bar und Valdanos.","editorialStory":"Rund um Stari Bar — Heimat des 2.200 Jahre alten Olivenbaums — und in der Bucht von Valdanos pflegen Familien über 100.000 Bäume der heimischen Sorte Žutica. Im Herbst handgepflückt und kalt gepresst überzeugt es mit grüner Mandelnote und feiner Pfeffrigkeit.","primaryLinkLabel":"Stari Bar entdecken"},"ru":{"productName":"Оливковое масло Жутица из Старого Бара","originPlace":"Старый Бар и Валданос","originRegionLabel":"Побережье Улциня и Бара","editorialLead":"Оливковое масло холодного отжима из древних рощ автохтонного сорта Жутица от Старого Бара до Валданоса.","editorialStory":"Вокруг Старого Бара, где растёт 2200-летняя Старая олива, и на склонах Валданоса семьи выращивают местный сорт Жутица. Собранное вручную осенью масло обладает золотисто-зелёным оттенком и нотами зелёного миндаля.","primaryLinkLabel":"Открыть Старый Бар"},"zh":{"productName":"老巴尔原生橄榄油（Žutica）","originPlace":"老巴尔与瓦尔达诺斯","originRegionLabel":"乌尔齐尼与巴尔海岸","editorialLead":"冷榨特级初榨橄榄油，源自老巴尔至瓦尔达诺斯山坡的古老本土 Žutica 橄榄林。","editorialStory":"在拥有 2,200 年古橄榄树的老巴尔与瓦尔达诺斯海湾，当地家族世代照料十余万株本土 Žutica 橄榄树。秋季手工采摘后数小时内冷榨，油体呈金绿色，带有青杏仁香气与清爽微辛尾韵。","primaryLinkLabel":"探索老巴尔与千年古橄榄树"}}'::jsonb,
    '/media/made-in-montenegro/stari_bar_olive_oil.jpg',
    'Golden-green extra-virgin Adriatic olive oil in a stoneware tasting bowl beside a dark glass bottle and fresh olives on sunlit ancient limestone in Stari Bar',
    '[{"id":"tg-me-olive-liquids","kind":"airline_liquids","verifiedSource":"Standard ICAO / EU & Montenegrin airport cabin liquid security rules (100 ml limit)","text":{"en":"Olive oil counts as a liquid at airport security (100 ml cabin limit). Pack 250 ml–750 ml dark glass bottles or metal tins sealed inside checked luggage.","sr":"Maslinovo ulje se na aerodromskoj kontroli računa kao tečnost (ograničenje 100 ml u ručnom prtljagu). Boce od 250–750 ml ili limenke spakujte u predati prtljag.","es":"El aceite de oliva se considera líquido en seguridad aeroportuaria (límite de 100 ml en cabina). Empaque botellas o latas de 250–750 ml en el equipaje facturado.","de":"Olivenöl zählt an der Sicherheitskontrolle als Flüssigkeit (100-ml-Grenze im Handgepäck). Verpacken Sie Flaschen oder Dosen (250–750 ml) im Aufgabegepäck.","ru":"Оливковое масло относится к жидкостям (лимит 100 мл в ручной клади). Бутылки или жестяные банки 250–750 мл перевозите в сдаваемом багаже.","zh":"橄榄油属于航空安检液态物品（随身限 100 毫升）。250–750 毫升深色玻璃瓶或铁罐装请密封后放入托运行李。"}}]'::jsonb,
    35,
    (SELECT id FROM public.recommendations WHERE source_id = 'me-ulcinj-01' AND country_code = 'ME' LIMIT 1),
    TRUE,
    'published'
  ),
  (
    (SELECT id FROM public.made_in_serbia_producers WHERE slug = 'origin-mim-durmitor-skorup' LIMIT 1),
    'ME',
    'mim-durmitor-skorup',
    'Durmitor skorup & Kolašin lisnati cheese',
    'High-pasture alpine dairy crafted in summer timber katuns from wildflower-fed mountain herds (May – September).',
    'Across the alpine plateaus of Durmitor, Sinjajevina, and Bjelasica, shepherds move herds to summer katuns between May and September. Fresh mountain milk is skimmed for rich golden skorup (matured clotted cream) and hand-folded into Kolašin’s signature paper-thin layered lisnati sir — traditionally served steaming over buckwheat kačamak.',
    '{"en":{"productName":"Durmitor skorup & Kolašin lisnati cheese","originPlace":"Žabljak & Kolašin","originRegionLabel":"Durmitor & Tara North","editorialLead":"High-pasture alpine dairy crafted in summer timber katuns from wildflower-fed mountain herds (May – September).","editorialStory":"Across the alpine plateaus of Durmitor, Sinjajevina, and Bjelasica, shepherds move herds to summer katuns between May and September. Fresh mountain milk is skimmed for rich golden skorup (matured clotted cream) and hand-folded into Kolašin’s signature paper-thin layered lisnati sir — traditionally served steaming over buckwheat kačamak.","primaryLinkLabel":"Explore Durmitor Katun Table"},"sr":{"productName":"Durmitorski skorup i kolašinski lisnati sir","originPlace":"Žabljak i Kolašin","originRegionLabel":"Durmitor i sjever Tare","editorialLead":"Planinski mliječni specijaliteti sa ljetnjih katuna i visokoplaninskih pašnjaka (maj – septembar).","editorialStory":"Na visoravnima Durmitora, Sinjajevine i Bjelasice stočari od maja do septembra izdižu na ljetnje katune. Od svježeg planinskog mlijeka prave se bogati zreli skorup i čuveni kolašinski lisnati sir koji se lista u tanke slojeve i služi uz topli kačamak.","primaryLinkLabel":"Istraži durmitorski katun"},"es":{"productName":"Skorup de Durmitor y queso lisnati de Kolašin","originPlace":"Žabljak y Kolašin","originRegionLabel":"Durmitor y Norte del Tara","editorialLead":"Lácteos alpinos elaborados en katuns estivales de alta montaña con leche de pastos de flores silvestres (mayo – septiembre).","editorialStory":"En las mesetas de Durmitor y Bjelasica, los pastores suben a los katuns de verano entre mayo y septiembre para elaborar el cremoso skorup y el delicado queso en láminas lisnati sir de Kolašin.","primaryLinkLabel":"Explorar Katun de Durmitor"},"de":{"productName":"Durmitor-Skorup & Kolašiner Lisnati-Käse","originPlace":"Žabljak & Kolašin","originRegionLabel":"Durmitor & Tara-Norden","editorialLead":"Alpine Milchtradition aus Sommer-Katuns im Hochgebirge von Wildblumenweiden (Mai – September).","editorialStory":"Auf den Hochplateaus von Durmitor und Bjelasica ziehen Hirten von Mai bis September auf die Sommeralmen (Katuns) und fertigen gereiften goldenen Skorup sowie den hauchdünn geschichteten Kolašiner Lisnati-Käse.","primaryLinkLabel":"Durmitor-Katun entdecken"},"ru":{"productName":"Дурмиторский скоруп и колашинский лиснатый сыр","originPlace":"Жабляк и Колашин","originRegionLabel":"Дурмитор и север Тары","editorialLead":"Высокогорные молочные деликатесы летних катунов с альпийских лугов (май – сентябрь).","editorialStory":"На высокогорных плато Дурмитора и Беласицы пастухи с мая по сентябрь готовят выдержанный золотистый скоруп и знаменитый колашинский слоёный сыр, который традиционно подают с горячим качамаком.","primaryLinkLabel":"Открыть катун Дурмитора"},"zh":{"productName":"杜米托尔高山奶油与科拉欣千层奶酪","originPlace":"扎布利亚克与科拉欣","originRegionLabel":"杜米托尔与塔拉北部","editorialLead":"源自 5 月至 9 月高山夏季牧场木屋（Katun）的手工乳制品，奶源来自野花草甸放牧牛羊。","editorialStory":"每年 5 月至 9 月，牧民赶着牛羊迁往杜米托尔与别拉西察高山夏季牧场，以鲜奶手工制作醇厚金黄的高山熟奶油（Skorup）和层薄如纸的科拉欣千层奶酪（Lisnati sir），常配热腾腾的荞麦玉米糊享用。","primaryLinkLabel":"探索杜米托尔高山牧场"}}'::jsonb,
    '/media/made-in-montenegro/durmitor_katun_cheese.jpg',
    'Hand-layered Kolašin lisnati cheese and golden Durmitor alpine skorup in a carved wooden bowl with rustic bread on a timber mountain katun table',
    '[{"id":"tg-me-dairy-customs","kind":"customs_prohibition","verifiedSource":"EU Commission Regulation (EU) 2019/2122 & perishable alpine dairy handling guidance","text":{"en":"Fresh lisnati cheese and skorup are perishable artisan dairy products and are generally prohibited in personal luggage entering the EU, UK, US, or Canada from non-EU countries. Best enjoyed fresh in Montenegro’s highlands (May–September).","sr":"Svježi lisnati sir i skorup su lako kvarljivi mliječni proizvodi i njihov unos u ličnom prtljagu u EU, Veliku Britaniju, SAD ili Kanadu nije dozvoljen. Najbolje ih je probati svježe na planinskim katunima (maj–septembar).","es":"El queso lisnati y el skorup son lácteos frescos perecederos y no suelen admitirse en el equipaje personal al entrar en la UE, Reino Unido o EE. UU. Disfrútelos frescos en la montaña (mayo–septiembre).","de":"Frischer Lisnati-Käse und Skorup sind verderbliche Milchprodukte und dürfen in der Regel nicht im Reisegepäck in die EU, das Vereinigte Königreich oder die USA eingeführt werden. Am besten frisch vor Ort genießen (Mai–September).","ru":"Свежий лиснатый сыр и скоруп — скоропортящиеся молочные продукты, запрещённые к ввозу в личном багаже в ЕС, Великобританию и США. Лучше всего пробовать их свежими в горах (май–сентябрь).","zh":"新鲜千层奶酪与高山奶油属易腐乳制品，且入境欧盟、英国、美国或加拿大通常禁止个人携带。建议 5 月至 9 月在黑山高山牧场现场品尝。"}}]'::jsonb,
    40,
    (SELECT id FROM public.recommendations WHERE source_id = 'me-durmitor-05' AND country_code = 'ME' LIMIT 1),
    TRUE,
    'published'
  ),
  (
    (SELECT id FROM public.made_in_serbia_producers WHERE slug = 'origin-mim-dobrota-lace' LIMIT 1),
    'ME',
    'mim-dobrota-lace',
    'Dobrota lace & Boka silver filigree',
    'Montenegro’s protected intangible maritime needlepoint craft alongside baroque Adriatic silver filigree.',
    'Passed down in the captains’ stone palaces of Dobrota and Perast since the 15th century, Dobrota lace (Dobrotska čipka) is worked with a single fine needle and white linen thread — historically sewn by seafarers’ wives while waiting for ships to return to Boka Bay. Today this protected intangible heritage sits alongside fine hand-twisted Adriatic silver filigree found in Kotor’s old workshops.',
    '{"en":{"productName":"Dobrota lace & Boka silver filigree","originPlace":"Dobrota & Perast","originRegionLabel":"Boka Bay & Kotor","editorialLead":"Montenegro’s protected intangible maritime needlepoint craft alongside baroque Adriatic silver filigree.","editorialStory":"Passed down in the captains’ stone palaces of Dobrota and Perast since the 15th century, Dobrota lace (Dobrotska čipka) is worked with a single fine needle and white linen thread — historically sewn by seafarers’ wives while waiting for ships to return to Boka Bay. Today this protected intangible heritage sits alongside fine hand-twisted Adriatic silver filigree found in Kotor’s old workshops.","primaryLinkLabel":"Explore Perast & Boka Bay"},"sr":{"productName":"Dobrotska čipka i bokeljski srebrni filigran","originPlace":"Dobrota i Perast","originRegionLabel":"Boka Kotorska i Kotor","editorialLead":"Zaštićeno nematerijalno kulturno dobro Boke uz tradicionalni ručni srebrni filigran starih kotorskih radionica.","editorialStory":"Njegovana u kapetanskim palatama Dobrote i Perasta još od 15. vijeka, dobrotska čipka izrađuje se jednom iglom i tankim lanenim koncem dok su porodice pomoraca čekale povratak brodova u zaliv. Danas ovo zaštićeno nasljeđe prati i fini bokeljski srebrni filigran.","primaryLinkLabel":"Istraži Perast i Boku"},"es":{"productName":"Encaje de Dobrota y filigrana de plata de Boka","originPlace":"Dobrota y Perast","originRegionLabel":"Bahía de Boka y Kotor","editorialLead":"Patrimonio inmaterial protegido de encaje a la aguja junto a la tradicional filigrana adriática en plata.","editorialStory":"Transmitido desde el siglo XV en los palacios de capitanes de Dobrota y Perast, el encaje de Dobrota se teje con una sola aguja e hilo fino de lino, acompañado en Kotor por delicadas piezas de filigrana de plata.","primaryLinkLabel":"Explorar Perast y Boka"},"de":{"productName":"Dobrota-Spitze & Boka-Silberfiligran","originPlace":"Dobrota & Perast","originRegionLabel":"Bucht von Kotor","editorialLead":"Geschütztes immaterielles Kulturerbe maritimer Nadelspitze neben barockem adriatischem Silberfiligran.","editorialStory":"Seit dem 15. Jahrhundert in den Kapitänspalästen von Dobrota und Perast überliefert, wird Dobrota-Spitze mit einer einzigen Nadel und feinem Leinengarn gearbeitet — begleitet von feiner Silberfiligrankunst in Kotor.","primaryLinkLabel":"Perast & Boka entdecken"},"ru":{"productName":"Добротское кружево и серебряная филигрань Боки","originPlace":"Доброта и Пераст","originRegionLabel":"Бока-Которская и Котор","editorialLead":"Охраняемое нематериальное наследие морского игольного кружева и барочная адриатическая серебряная филигрань.","editorialStory":"Передаваемое в капитанских палатах Доброты и Пераста с XV века, добротское кружево создаётся одной иглой и тонкой льняной нитью, а старинные мастерские Котора сохраняют искусство серебряной филиграни.","primaryLinkLabel":"Открыть Пераст и Боку"},"zh":{"productName":"多布罗塔手工蕾丝与博卡银丝工艺","originPlace":"多布罗塔与佩拉斯特","originRegionLabel":"博卡湾与科托尔","editorialLead":"黑山受保护的非物质文化遗产——海员世家针绣蕾丝，以及巴洛克风格的亚得里亚海手工银丝。","editorialStory":"自 15 世纪以来在多布罗塔与佩拉斯特船长府邸代代相传，多布罗塔蕾丝以单针细亚麻线手工绣制而成；科托尔老城工坊同时延续着精致的传统手工银丝花丝首饰工艺。","primaryLinkLabel":"探索佩拉斯特与博卡湾"}}'::jsonb,
    '/media/made-in-montenegro/dobrota_lace_filigree.jpg',
    'Handmade ivory needlepoint Dobrota lace cloth beside delicate Adriatic silver filigree earrings resting on Boka Bay limestone and natural linen',
    '[{"id":"tg-me-lace-handling","kind":"handling","verifiedSource":"Standard airline cabin baggage rules for textiles & non-liquid artisan crafts","text":{"en":"Lightweight, non-liquid, and cabin-baggage friendly. Keep handmade lace flat inside tissue paper and store silver filigree in a small padded pouch in your carry-on.","sr":"Lagano, bez tečnosti i idealno za ručni prtljag. Ručno rađenu čipku čuvajte ravno u mekom papiru, a srebrni filigran u manjoj zaštićenoj kutijici u kabinskom prtljagu.","es":"Ligero, sin líquidos y perfecto para equipaje de cabina. Guarde el encaje plano en papel de seda y la filigrana de plata en un estuche pequeño.","de":"Leicht, flüssigkeitsfrei und ideal fürs Handgepäck. Bewahren Sie handgearbeitete Spitze flach in Seidenpapier und Silberfiligran in einem kleinen Etui auf.","ru":"Лёгкое, без жидкостей и идеально для ручной клади. Храните кружево в тонкой бумаге, а серебряную филигрань — в небольшом футляре.","zh":"轻巧无液体，非常适合随身携带登机。建议将手工蕾丝平放于软纸中，银丝花丝饰品装入软衬小盒放于随身包内。"}}]'::jsonb,
    35,
    (SELECT id FROM public.recommendations WHERE source_id = 'me-boka-01' AND country_code = 'ME' LIMIT 1),
    TRUE,
    'published'
  ),
  (
    (SELECT id FROM public.made_in_serbia_producers WHERE slug = 'origin-mic-pag-cheese' LIMIT 1),
    'HR',
    'mic-pag-cheese',
    'Pag Island Paški Sir (PDO)',
    'EU Protected Designation of Origin sheep cheese shaped by Pag’s salt-laden bura wind and wild coastal sage.',
    'On the stark white karst pastures of the Island of Pag, small native Paška ovca sheep graze on wild sage, immortelle, and rosemary dusted with Adriatic sea salt carried by winter bura gales. Aged wheels of Paški sir develop a crystalline, richly aromatic texture prized across Croatia — traditionally served with figs, olives, and a glass of Dalmatian red wine.',
    '{"en":{"productName":"Pag Island Paški Sir (PDO)","originPlace":"Kolan & Island of Pag","originRegionLabel":"Zadar, Plitvice & Northern Dalmatia","editorialLead":"EU Protected Designation of Origin sheep cheese shaped by Pag’s salt-laden bura wind and wild coastal sage.","editorialStory":"On the stark white karst pastures of the Island of Pag, small native Paška ovca sheep graze on wild sage, immortelle, and rosemary dusted with Adriatic sea salt carried by winter bura gales. Aged wheels of Paški sir develop a crystalline, richly aromatic texture prized across Croatia — traditionally served with figs, olives, and a glass of Dalmatian red wine.","primaryLinkLabel":"Explore Pag Island Cheese & Salt Flats"},"sr":{"productName":"Paški sir (ZOI)","originPlace":"Kolan i otok Pag","originRegionLabel":"Zadar, Plitvice i sjeverna Dalmacija","editorialLead":"Zaštićeni ovčji sir s oznakom izvornosti, oblikovan paškom burom, morskom soli i samoniklom kaduljom.","editorialStory":"Na bijelom kršu otoka Paga autohtone paške ovce pasu ljekovitu kadulju i smilje posuto morskom soli koju donosi zimska bura. Zreli kolutovi Paškog sira prepoznatljivi su po kristalnoj strukturi i bogatoj aromi.","primaryLinkLabel":"Istraži otok Pag i sirane"},"es":{"productName":"Queso Paški Sir de Pag (DOP)","originPlace":"Kolan e Isla de Pag","originRegionLabel":"Zadar, Plitvice y Dalmacia Norte","editorialLead":"Queso de oveja con Denominación de Origen Protegida de la UE, marcado por el viento bura y la salvia silvestre.","editorialStory":"En los pastos kársticos de la isla de Pag, las ovejas autóctonas pastan salvia e inmortelle cubiertas de sal marina por el viento bura. Curado durante meses, el Paški sir ofrece una textura cristalina y aromática.","primaryLinkLabel":"Explorar la Isla de Pag"},"de":{"productName":"Paški Sir von der Insel Pag (g.U.)","originPlace":"Kolan & Insel Pag","originRegionLabel":"Zadar, Plitvice & Norddalmatien","editorialLead":"EU-geschützter Schafskäse, geprägt vom salzigen Bura-Wind und wildem Küstensalbei der Insel Pag.","editorialStory":"Auf den kargen Kalksteinweiden der Insel Pag weiden heimische Schafe auf wildem Salbei und Strohblumen, bestäubt von Adria-Meersalz. Gereifter Paški Sir besticht durch seine kristalline Textur und feine Würze.","primaryLinkLabel":"Insel Pag entdecken"},"ru":{"productName":"Пажский сыр с острова Паг (PDO)","originPlace":"Колан и остров Паг","originRegionLabel":"Задар, Плитвицы и Северная Далмация","editorialLead":"Овечий сыр с защищённым происхождением ЕС, созданный ветром бура, морской солью и диким шалфеем.","editorialStory":"На белых карстовых пастбищах острова Паг местные овцы пасутся на диком шалфее и бессмертнике, покрытом морской солью. Выдержанный Пажский сыр славится плотной кристальной текстурой и насыщенным ароматом.","primaryLinkLabel":"Открыть остров Паг"},"zh":{"productName":"帕格岛帕什基绵羊奶酪（EU PDO）","originPlace":"科兰与帕格岛","originRegionLabel":"扎达尔、十六湖与北达尔马提亚","editorialLead":"欧盟原产地保护绵羊奶酪，风味源于帕格岛裹挟海盐的布拉季风与野生鼠尾草牧场。","editorialStory":"在帕格岛苍白的喀斯特石坡上，本土绵羊啃食着沾染亚得里亚海盐分的野生鼠尾草与蜡菊。经数月窖藏熟成的帕什基奶酪质地酥脆、晶体细密、香气浓郁，是克罗地亚最具代表性的风土奶酪。","primaryLinkLabel":"探索帕格岛奶酪与盐田"}}'::jsonb,
    '/media/made-in-croatia/pag_paski_sir.jpg',
    'Aged golden wedges and an intact wheel of Croatian Paski sir sheep cheese resting on an olive-wood board with wild sage, figs, and sea salt over sunlit Pag limestone',
    '[{"id":"tg-hr-pag-cheese-customs","kind":"customs_prohibition","verifiedSource":"EU single-market personal baggage rules & non-EU (US/UK/AU/CA) hard-cheese import guidance","text":{"en":"Croatia is an EU member state, so travelers flying within the EU may carry vacuum-sealed Paški sir in luggage. Travelers returning to non-EU countries (such as Australia, Canada, or the US) should check destination dairy rules and request factory vacuum-sealing.","sr":"Hrvatska je članica EU-a pa putnici unutar EU-a mogu ponijeti vakuumirani Paški sir u prtljagu. Za letove izvan EU-a provjerite carinska pravila odredišne zemlje za tvrde sireve.","es":"Croacia pertenece a la UE, por lo que dentro de la UE puede llevar Paški sir envasado al vacío. Para destinos fuera de la UE, consulte las normas locales sobre lácteos.","de":"Kroatien ist EU-Mitglied – innerhalb der EU darf vakuumverpackter Paški Sir im Gepäck mitgeführt werden. Bei Reisen außerhalb der EU bitte die jeweiligen Einfuhrregeln für Käse prüfen.","ru":"Хорватия входит в ЕС, поэтому при перелётах внутри ЕС вакуумный Пажский сыр можно везти в багаже. Для стран вне ЕС проверьте местные правила ввоза сыров.","zh":"克罗地亚为欧盟成员国，欧盟境内航班可随行李携带真空包装的帕格奶酪；前往欧盟以外国家请提前查询当地硬质奶酪入境规定。"}}]'::jsonb,
    40,
    (SELECT id FROM public.recommendations WHERE source_id = 'hr-zadar-05' AND country_code = 'HR' LIMIT 1),
    TRUE,
    'published'
  ),
  (
    (SELECT id FROM public.made_in_serbia_producers WHERE slug = 'origin-mic-istria-truffle-oil' LIMIT 1),
    'HR',
    'mic-istria-truffle-oil',
    'Istrian White Truffle & Extra-Virgin Olive Oil (PDO)',
    'Autumn white truffles from the oak forests of the Mirna valley paired with award-winning cold-pressed Istrian olive oil.',
    'Beneath the hilltop towns of Motovun and Buzet, damp oak woods shelter Croatia’s prized Istrian white truffle (Tuber magnatum pico), foraged each autumn with trained dogs. Across the sunlit red-earth hills toward Vodnjan and Rovinj, native Buža and Istarska Bjelica groves yield vibrant, intensely peppery EU PDO Istra extra-virgin olive oil.',
    '{"en":{"productName":"Istrian White Truffle & Extra-Virgin Olive Oil (PDO)","originPlace":"Motovun, Buzet & Vodnjan","originRegionLabel":"Istria, Rovinj & Pula","editorialLead":"Autumn white truffles from the oak forests of the Mirna valley paired with award-winning cold-pressed Istrian olive oil.","editorialStory":"Beneath the hilltop towns of Motovun and Buzet, damp oak woods shelter Croatia’s prized Istrian white truffle (Tuber magnatum pico), foraged each autumn with trained dogs. Across the sunlit red-earth hills toward Vodnjan and Rovinj, native Buža and Istarska Bjelica groves yield vibrant, intensely peppery EU PDO Istra extra-virgin olive oil.","primaryLinkLabel":"Explore Motovun Forest & Istrian Hills"},"sr":{"productName":"Istarski bijeli tartuf i ekstra djevičansko maslinovo ulje (ZOI)","originPlace":"Motovun, Buzet i Vodnjan","originRegionLabel":"Istra, Rovinj i Pula","editorialLead":"Jesenski bijeli tartufi iz hrastovih šuma doline Mirne uz nagrađivana hladno prešana istarska maslinova ulja.","editorialStory":"Podno Motovuna i Buzeta vlažne hrastove šume čuvaju dragocjeni istarski bijeli tartuf, dok sunčani crvenkasti brežuljci prema Vodnjanu daju vrhunsko ekstra djevičansko ulje autohtonih sorti Buža i Istarska bjelica.","primaryLinkLabel":"Istraži Motovun i istarske brežuljke"},"es":{"productName":"Trufa Blanca y Aceite de Oliva Virgen Extra de Istria (DOP)","originPlace":"Motovun, Buzet y Vodnjan","originRegionLabel":"Istria, Rovinj y Pula","editorialLead":"Trufa blanca otoñal de los robledales del valle del Mirna junto al premiado aceite de oliva virgen extra de Istria.","editorialStory":"Bajo Motovun y Buzet crecen las preciadas trufas blancas de Istria, mientras que los olivares autóctonos de Buža e Istarska Bjelica producen un aceite virgen extra con DOP Istra de aromas verdes e intensos.","primaryLinkLabel":"Explorar Motovun e Istria"},"de":{"productName":"Istrischer Weißer Trüffel & Natives Olivenöl Extra (g.U.)","originPlace":"Motovun, Buzet & Vodnjan","originRegionLabel":"Istrien, Rovinj & Pula","editorialLead":"Herbstliche weiße Trüffel aus den Eichenwäldern des Mirna-Tals und preisgekröntes kaltgepresstes istrisches Olivenöl.","editorialStory":"Unterhalb von Motovun und Buzet gedeiht der kostbare istrische weiße Trüffel, während sonnige Haine rund um Vodnjan aus heimischen Sorten wie Buža und Istarska Bjelica pfeffriges Olivenöl extra mit EU-Siegel g.U. hervorbringen.","primaryLinkLabel":"Motovun & Istrien entdecken"},"ru":{"productName":"Истрийский белый трюфель и оливковое масло Extra Virgin (PDO)","originPlace":"Мотовун, Бузет и Воднян","originRegionLabel":"Истрия, Ровинь и Пула","editorialLead":"Осенние белые трюфели дубовых лесов долины Мирны и титулованное оливковое масло холодного отжима Истрии.","editorialStory":"В дубовых рощах под Мотовуном и Бузетом осенью собирают редкий белый трюфель, а из местных сортов оливок Бужа и Истарска Бьелица получают яркое перечное масло категории EU PDO.","primaryLinkLabel":"Открыть Мотовун и Истрию"},"zh":{"productName":"伊斯特拉白松露与特级初榨橄榄油（EU PDO）","originPlace":"莫托文、布泽特与沃德年","originRegionLabel":"伊斯特拉、罗维尼与普拉","editorialLead":"米尔纳河谷橡木林秋季珍稀白松露，邂逅屡获国际金奖的冷榨伊斯特拉特级初榨橄榄油。","editorialStory":"在莫托文与布泽特山城脚下的湿润橡木林中，每年秋季由猎犬寻获珍贵的伊斯特拉白松露；而向阳红土山坡上的本土橄榄品种则冷榨出翠绿辛香的欧盟 PDO 特级初榨橄榄油。","primaryLinkLabel":"探索莫托文森林与伊斯特拉山城"}}'::jsonb,
    '/media/made-in-croatia/istria_truffle_olive.jpg',
    'Freshly foraged Istrian white truffles on natural linen beside vibrant emerald-gold Istrian extra-virgin olive oil, green olives, and rustic country bread inside a Motovun stone konoba',
    '[{"id":"tg-hr-olive-liquids","kind":"airline_liquids","verifiedSource":"Standard ICAO / EU airport cabin liquid security rules (100 ml limit)","text":{"en":"Olive oil and truffle oil count as liquids at airport security (100 ml cabin limit). Pack 250 ml–750 ml dark glass bottles or tins padded inside checked baggage.","sr":"Maslinovo ulje i ulja s tartufima ubrajaju se u tekućine (ograničenje 100 ml u ručnoj prtljazi). Boce od 250–750 ml spakirajte u predanu prtljagu.","es":"El aceite de oliva se considera líquido en seguridad aeroportuaria (límite de 100 ml en cabina). Empaque botellas de 250–750 ml en el equipaje facturado.","de":"Olivenöl zählt als Flüssigkeit im Handgepäck (100-ml-Grenze). Verpacken Sie Flaschen (250–750 ml) gut gepolstert im Aufgabegepäck.","ru":"Оливковое и трюфельное масло относятся к жидкостям (лимит 100 мл в ручной клади). Бутылки 250–750 мл везите в сдаваемом багаже.","zh":"橄榄油及松露油均属航空液态物品（随身限 100 毫升）。250–750 毫升深色玻璃瓶请妥善包裹后办理托运。"}}]'::jsonb,
    45,
    (SELECT id FROM public.recommendations WHERE source_id = 'hr-istria-03' AND country_code = 'HR' LIMIT 1),
    TRUE,
    'published'
  ),
  (
    (SELECT id FROM public.made_in_serbia_producers WHERE slug = 'origin-mic-peljesac-dingac' LIMIT 1),
    'HR',
    'mic-peljesac-dingac',
    'Pelješac Dingač Plavac Mali Wine (PDO)',
    'Croatia’s first protected wine appellation (1961): hand-tended Plavac Mali vines cascading down 45° coastal cliffs above the Adriatic.',
    'Accessible through a narrow stone tunnel carved straight through the Pelješac ridge, the sun-drenched Dingač slopes receive triple solar reflection — direct sun, glowing white limestone, and shimmering Adriatic water. Harvested entirely by hand, Dingač Plavac Mali yields velvety, full-bodied garnet reds layered with dark fig, carob, and Mediterranean herbs.',
    '{"en":{"productName":"Pelješac Dingač Plavac Mali Wine (PDO)","originPlace":"Potomje & Dingač, Pelješac","originRegionLabel":"Dubrovnik & Southern Dalmatia","editorialLead":"Croatia’s first protected wine appellation (1961): hand-tended Plavac Mali vines cascading down 45° coastal cliffs above the Adriatic.","editorialStory":"Accessible through a narrow stone tunnel carved straight through the Pelješac ridge, the sun-drenched Dingač slopes receive triple solar reflection — direct sun, glowing white limestone, and shimmering Adriatic water. Harvested entirely by hand, Dingač Plavac Mali yields velvety, full-bodied garnet reds layered with dark fig, carob, and Mediterranean herbs.","primaryLinkLabel":"Explore Pelješac Dingač Cellars"},"sr":{"productName":"Pelješki Dingač — Plavac mali (ZOI)","originPlace":"Potomje i Dingač, Pelješac","originRegionLabel":"Dubrovnik i južna Dalmacija","editorialLead":"Prvo hrvatsko vino sa zaštićenim podrijetlom (1961.): ručno obrađivani vinogradi Plavca malog na strmim padinama iznad mora.","editorialStory":"Iza kamenog tunela Dingač spuštaju se osunčane padine s trostrukom insolacijom — sunca, bijelog kamena i odsjaja Jadrana. Ručno ubrani Plavac mali daje snažna, baršunasta crna vina s notama suhe smokve i rogača.","primaryLinkLabel":"Istraži podrume Dingača na Pelješcu"},"es":{"productName":"Vino Dingač Plavac Mali de Pelješac (DOP)","originPlace":"Potomje y Dingač, Pelješac","originRegionLabel":"Dubrovnik y Dalmacia Sur","editorialLead":"Primera denominación de vino protegida de Croacia (1961): cepas de Plavac Mali cultivadas a mano sobre acantilados frente al Adriático.","editorialStory":"Tras el túnel de piedra de Dingač, las empinadas laderas reciben triple reflejo solar del cielo, la caliza y el mar, dando tintos intensos de higo maduro, algarroba y hierbas mediterráneas.","primaryLinkLabel":"Explorar bodegas de Pelješac"},"de":{"productName":"Pelješac Dingač Plavac Mali Wein (g.U.)","originPlace":"Potomje & Dingač, Pelješac","originRegionLabel":"Dubrovnik & Süddalmatien","editorialLead":"Kroatiens erste geschützte Weinlage (1961): handgelesener Plavac Mali von steilen Kalksteinhängen direkt über der Adria.","editorialStory":"Durch den Steintunnel von Dingač erreichbar, genießen die sonnenverwöhnten Steillagen dreifache Sonneneinstrahlung von Himmel, Fels und Meer — für tiefgründige Rotweine mit Feigen- und Kräuternoten.","primaryLinkLabel":"Weinkeller auf Pelješac entdecken"},"ru":{"productName":"Вино Дингач Плавац Мали с Пелешаца (PDO)","originPlace":"Потомье и Дингач, Пелешац","originRegionLabel":"Дубровник и Южная Далмация","editorialLead":"Первое защищённое вино Хорватии (1961): лозы Плавац Мали на крутых прибрежных склонах над Адриатикой.","editorialStory":"За каменным туннелем Дингач крутые виноградники получают тройное отражение солнца от неба, известняка и моря, рождая бархатистые красные вина с оттенками инжира и средиземноморских трав.","primaryLinkLabel":"Открыть погреба Пелешаца"},"zh":{"productName":"佩列沙茨丁加奇普拉瓦茨红酒（EU PDO）","originPlace":"波托姆耶与丁加奇，佩列沙茨","originRegionLabel":"杜布罗夫尼克与南达尔马提亚","editorialLead":"克罗地亚首个法定保护葡萄酒产区（1961年），45度临海峭壁上手工采摘的普拉瓦茨·马里干红。","editorialStory":"穿过佩列沙茨山脊石砌隧道，向阳峭壁上的丁加奇葡萄园享有阳光、白色石灰岩与亚得里亚海面三重反射光照，纯手工采收酿造出醇厚丝滑、带有无花果与地中海香草风味的干红佳酿。","primaryLinkLabel":"探索佩列沙茨丁加奇酒窖"}}'::jsonb,
    '/media/made-in-croatia/peljesac_dingac_wine.jpg',
    'Crystal glass of deep garnet Peljesac Dingac Plavac Mali red wine on a weathered oak barrel beside dark grapes inside a stone cellar framing sunlit Adriatic coastal vineyards',
    '[{"id":"tg-hr-dingac-liquids","kind":"airline_liquids","verifiedSource":"Standard ICAO / EU airport cabin liquid security rules (100 ml limit)","text":{"en":"Airport security limits liquids in cabin baggage to 100 ml containers. Pack full-size Dingač bottles (750 ml) securely padded inside checked luggage unless bought post-security.","sr":"Zračna sigurnost ograničava tekućine u ručnoj prtljazi na 100 ml. Cijele boce Dingača (750 ml) dobro zaštitite u predanoj prtljazi.","es":"La seguridad aeroportuaria limita los líquidos en cabina a 100 ml. Empaque las botellas de Dingač (750 ml) protegidas en el equipaje facturado.","de":"Flughafensicherheitsregeln begrenzen Flüssigkeiten im Handgepäck auf 100 ml. Verpacken Sie ganze Dingač-Flaschen (750 ml) sicher im Aufgabegepäck.","ru":"Правила авиабезопасности ограничивают жидкости в ручной клади до 100 мл. Полные бутылки Дингача (750 мл) перевозите в сдаваемом багаже.","zh":"机场安检规定随身液态物品单瓶不超过 100 毫升。整瓶丁加奇红酒（750 毫升）请加厚防震包裹后办理托运。"}}]'::jsonb,
    45,
    (SELECT id FROM public.recommendations WHERE source_id = 'hr-dubrovnik-04' AND country_code = 'HR' LIMIT 1),
    TRUE,
    'published'
  ),
  (
    (SELECT id FROM public.made_in_serbia_producers WHERE slug = 'origin-mic-brac-stone' LIMIT 1),
    'HR',
    'mic-brac-stone',
    'Brač White Limestone Craft & Olive Oil (PDO)',
    'Hand-chiseled luminous white Brač stone from Pučišća’s historic masonry tradition alongside island Oblica olive oil.',
    'Quarried on the Island of Brač since Roman times — when it built Emperor Diocletian’s Palace in Split — radiant white Brač limestone is still shaped by hand with traditional forged chisels at Pučišća’s renowned Stonemasonry School. Just inland in the ancient village of Škrip, historic stone mills celebrate Brač’s native Oblica extra-virgin olive oil (EU PDO).',
    '{"en":{"productName":"Brač White Limestone Craft & Olive Oil (PDO)","originPlace":"Pučišća & Škrip, Island of Brač","originRegionLabel":"Split, Hvar & Central Dalmatia","editorialLead":"Hand-chiseled luminous white Brač stone from Pučišća’s historic masonry tradition alongside island Oblica olive oil.","editorialStory":"Quarried on the Island of Brač since Roman times — when it built Emperor Diocletian’s Palace in Split — radiant white Brač limestone is still shaped by hand with traditional forged chisels at Pučišća’s renowned Stonemasonry School. Just inland in the ancient village of Škrip, historic stone mills celebrate Brač’s native Oblica extra-virgin olive oil (EU PDO).","primaryLinkLabel":"Explore Brač Stonemasonry & Škrip"},"sr":{"productName":"Brački bijeli kamen i bračko maslinovo ulje (ZOI)","originPlace":"Pučišća i Škrip, otok Brač","originRegionLabel":"Split, Hvar i srednja Dalmacija","editorialLead":"Ručno klesani bijeli brački kamen iz stoljetne pučiške klesarske tradicije i zaštićeno bračko ulje sorte Oblica.","editorialStory":"Vađen na Braču još od antičkih vremena kada je gradio Dioklecijanovu palaču u Splitu, blistavi brački kamen i danas se ručno obrađuje u čuvenoj Klesarskoj školi u Pučišćima, nedaleko od starog muzeja maslinarstva u Škripu.","primaryLinkLabel":"Istraži Pučišća i Škrip na Braču"},"es":{"productName":"Piedra Blanca de Brač y Aceite de Oliva (DOP)","originPlace":"Pučišća y Škrip, Isla de Brač","originRegionLabel":"Split, Hvar y Dalmacia Central","editorialLead":"Piedra caliza blanca tallada a mano en la histórica escuela de cantería de Pučišća junto al aceite de oliva DOP de Brač.","editorialStory":"Extraída desde época romana para levantar el Palacio de Diocleciano en Split, la luminosa piedra de Brač sigue esculpiéndose a cincel en Pučišća, a pocos minutos de los molinos históricos de Škrip.","primaryLinkLabel":"Explorar Pučišća y Škrip en Brač"},"de":{"productName":"Weißer Brač-Kalkstein & Brač-Olivenöl (g.U.)","originPlace":"Pučišća & Škrip, Insel Brač","originRegionLabel":"Split, Hvar & Mitteldalmatien","editorialLead":"Handbehauener weißer Brač-Stein aus der Steinmetztradition von Pučišća und inseltypischem Oblica-Olivenöl.","editorialStory":"Seit römischer Zeit für den Diokletianpalast in Split abgebaut, wird der leuchtend weiße Brač-Kalkstein in der Steinmetzschule von Pučišća noch immer von Hand gemeißelt – unweit der historischen Ölmühle von Škrip.","primaryLinkLabel":"Brač & Pučišća entdecken"},"ru":{"productName":"Белый камень Брача и оливковое масло (PDO)","originPlace":"Пучишча и Шкрип, остров Брач","originRegionLabel":"Сплит, Хвар и Средняя Далмация","editorialLead":"Белый известняк ручной резки из знаменитой школы каменотёсов Пучишчи и островное оливковое масло Обрица.","editorialStory":"Сияющий белый камень Брача добывается со времён постройки дворца Диоклетиана в Сплите и по сей день обрабатывается вручную в Пучишче рядом со старинным музеем оливкового масла в Шкрипе.","primaryLinkLabel":"Открыть Пучишчу и Шкрип"},"zh":{"productName":"布拉奇白石雕刻工艺与橄榄油（EU PDO）","originPlace":"普契什查与什克里普，布拉奇岛","originRegionLabel":"斯普利特、赫瓦尔与中达尔马提亚","editorialLead":"源自普契什查百年石雕学校的手工白石灰岩雕刻，以及布拉奇岛本土 Oblica 品种 PDO 橄榄油。","editorialStory":"自古罗马时期为戴克里先宫采石以来，洁白温润的布拉奇石灰岩至今仍在普契什查传统石雕学校以手工钢凿精雕细琢；不远处的古村什克里普则保留着悠久的岛屿橄榄榨油传统。","primaryLinkLabel":"探索布拉奇石雕学校与橄榄油博物馆"}}'::jsonb,
    '/media/made-in-croatia/brac_stone_craft.jpg',
    'Hand-carved luminous white Brac limestone rosette and vessel beside forged stonemason chisels and a wooden mallet inside a sunlit Dalmatian workshop in Pucisca',
    '[{"id":"tg-hr-brac-stone-handling","kind":"handling","verifiedSource":"Standard airline cabin & checked baggage weight/fragility guidelines for stone crafts","text":{"en":"Small carved Brač limestone keepsakes (mortars, candle holders, bookends) are non-liquid and cabin-friendly, though heavy — wrap in soft clothing and check your airline’s carry-on weight limit.","sr":"Manji predmeti od bračkog kamena nemaju ograničenje za tekućine i mogu u ručnu prtljagu, ali su teži — zamotajte ih u meku odjeću i pripazite na dopuštenu težinu prtljage.","es":"Las piezas pequeñas de piedra de Brač no tienen restricción de líquidos, pero pesan: envuélvalas bien y revise el límite de peso de su equipaje.","de":"Kleine geschnitzte Objekte aus Brač-Stein sind flüssigkeitsfrei und handgepäcktauglich, jedoch schwer – gut polstern und das Gewichtslimit beachten.","ru":"Небольшие изделия из брачского камня не содержат жидкостей, но довольно тяжелы — оберните их мягкой тканью и учтите лимит веса багажа.","zh":"布拉奇白石手工器皿不含液体、可随身携带，但自重较沉，建议用软衣物包裹并留意航空公司手提行李限重。"}}]'::jsonb,
    40,
    (SELECT id FROM public.recommendations WHERE source_id = 'hr-split-04' AND country_code = 'HR' LIMIT 1),
    TRUE,
    'published'
  ),
  (
    (SELECT id FROM public.made_in_serbia_producers WHERE slug = 'origin-mic-pag-lace-licitar' LIMIT 1),
    'HR',
    'mic-pag-lace-licitar',
    'UNESCO Croatian Lace & Zagreb Licitar Heart',
    'Two UNESCO Intangible Cultural Heritage icons: hand-glazed crimson Licitar hearts and intricate Croatian needle & bobbin lace.',
    'Inscribed on UNESCO’s Representative List of the Intangible Cultural Heritage of Humanity, northern Croatia’s glazed crimson Licitar gingerbread hearts (medicarstvo) have been handcrafted by guild workshops in Zagreb, Samobor, and Varaždin since the 16th century as tokens of affection. Alongside them, Croatia’s UNESCO lacemaking traditions of Lepoglava, Pag, and Hvar represent centuries of patient geometric artistry.',
    '{"en":{"productName":"UNESCO Croatian Lace & Zagreb Licitar Heart","originPlace":"Zagreb, Lepoglava & Pag","originRegionLabel":"Zagreb & Continental Croatia","editorialLead":"Two UNESCO Intangible Cultural Heritage icons: hand-glazed crimson Licitar hearts and intricate Croatian needle & bobbin lace.","editorialStory":"Inscribed on UNESCO’s Representative List of the Intangible Cultural Heritage of Humanity, northern Croatia’s glazed crimson Licitar gingerbread hearts (medicarstvo) have been handcrafted by guild workshops in Zagreb, Samobor, and Varaždin since the 16th century as tokens of affection. Alongside them, Croatia’s UNESCO lacemaking traditions of Lepoglava, Pag, and Hvar represent centuries of patient geometric artistry.","primaryLinkLabel":"Explore Zagreb Upper Town & Craft Heritage"},"sr":{"productName":"Hrvatsko čipkarstvo i zagrebačko licitarsko srce (UNESCO)","originPlace":"Zagreb, Lepoglava i Pag","originRegionLabel":"Zagreb i kontinentalna Hrvatska","editorialLead":"Dva bisera UNESCO-ove nematerijalne baštine: ručno ukrašeno crveno licitarsko srce i profinjena hrvatska čipka.","editorialStory":"Upisana na UNESCO-ov popis nematerijalne kulturne baštine, sjevernohrvatska medičarska tradicija izrade licitarskih srca njeguje se u Zagrebu, Samoboru i Varaždinu od 16. stoljeća, uz jedinstveno čipkarstvo Lepoglave, Paga i Hvara.","primaryLinkLabel":"Istraži zagrebački Gornji grad"},"es":{"productName":"Encaje Croata UNESCO y Corazón Licitar de Zagreb","originPlace":"Zagreb, Lepoglava y Pag","originRegionLabel":"Zagreb y Croacia Continental","editorialLead":"Dos iconos Patrimonio Inmaterial de la UNESCO: corazones Licitar esmaltados en rojo y encaje tradicional croata.","editorialStory":"Reconocidos por la UNESCO, los corazones artesanales Licitar se elaboran en Zagreb, Samobor y Varaždin desde el siglo XVI como símbolo de afecto, junto al exquisito arte del encaje de Lepoglava, Pag y Hvar.","primaryLinkLabel":"Explorar la Ciudad Alta de Zagreb"},"de":{"productName":"UNESCO-Kroatische Spitze & Zagreber Licitar-Herz","originPlace":"Zagreb, Lepoglava & Pag","originRegionLabel":"Zagreb & Kontinentalkroatien","editorialLead":"Zwei Ikonen des UNESCO-Kulturerbes: handverzierte rote Licitar-Herzen und kunstvolle kroatische Spitzenklöppelei.","editorialStory":"Die seit dem 16. Jahrhundert in Zagreb, Samobor und Varaždin gefertigten roten Licitar-Herzen sowie die Spitzenkunst aus Lepoglava, Pag und Hvar gehören zum immateriellen UNESCO-Kulturerbe Kroatiens.","primaryLinkLabel":"Zagrebs Oberstadt entdecken"},"ru":{"productName":"Хорватское кружево ЮНЕСКО и загребское сердце Лицитар","originPlace":"Загреб, Лепоглава и Паг","originRegionLabel":"Загреб и континентальная Хорватия","editorialLead":"Два шедевра нематериального наследия ЮНЕСКО: алые пряничные сердца Лицитар и тончайшее хорватское кружево.","editorialStory":"С XVI века мастера Загреба, Самобора и Вараждина вручную расписывают алые сердца Лицитар, а кружевоплетение Лепоглавы, Пага и Хвара бережно сохраняет многовековую геометрию нити.","primaryLinkLabel":"Открыть Верхний город Загреба"},"zh":{"productName":"克罗地亚联合国非遗蕾丝与萨格勒布红心（Licitar）","originPlace":"萨格勒布、莱波格拉瓦与帕格","originRegionLabel":"萨格勒布与内陆克罗地亚","editorialLead":"两项联合国教科文组织非物质文化遗产瑰宝：手工朱红姜饼红心（Licitar）与精致克罗地亚手工蕾丝。","editorialStory":"自 16 世纪起，萨格勒布、萨莫博尔与瓦拉日丁的传统作坊便以手绘朱红釉面姜饼红心传递爱意；与此同时，莱波格拉瓦、帕格岛与赫瓦尔岛的手工蕾丝技艺凝聚了数百年匠心几何之美。","primaryLinkLabel":"探索萨格勒布上城与非遗工坊"}}'::jsonb,
    '/media/made-in-croatia/croatia_lace_licitar.jpg',
    'Intricate handmade ivory Croatian needlepoint lace draped on natural linen beside a traditional crimson glazed Zagreb Licitar heart decorated with white icing filigree',
    '[{"id":"tg-hr-lace-licitar-handling","kind":"handling","verifiedSource":"Standard airline cabin baggage rules for textiles & decorative non-liquid craft keepsakes","text":{"en":"Lightweight, non-liquid, and cabin-baggage friendly. Keep handmade lace flat inside tissue paper and place glazed Licitar hearts in a small rigid box inside your carry-on so icing filigree stays pristine.","sr":"Lagano, bez tekućina i idealno za ručnu prtljagu. Čipku čuvajte ravno u papiru, a licitarsko srce u čvrstoj kutijici u kabinskoj prtljazi kako bi ukrasi ostali netaknuti.","es":"Ligero, sin líquidos y apto para cabina. Guarde el encaje plano en papel de seda y el corazón Licitar en una caja rígida pequeña.","de":"Leicht, flüssigkeitsfrei und ideal fürs Handgepäck. Bewahren Sie Spitze flach in Seidenpapier und das Licitar-Herz in einer kleinen festen Schachtel auf.","ru":"Лёгкое, без жидкостей и удобно для ручной клади. Храните кружево в тонкой бумаге, а сердце Лицитар — в небольшой жёсткой коробочке.","zh":"轻巧无液体，非常适合随身携带登机。手工蕾丝建议平放于软纸中，红心姜饼饰品放入硬质小盒以防糖霜纹饰压损。"}}]'::jsonb,
    35,
    (SELECT id FROM public.recommendations WHERE source_id = 'hr-zagreb-01' AND country_code = 'HR' LIMIT 1),
    TRUE,
    'published'
  )
ON CONFLICT (slug) DO UPDATE SET
  country_code = EXCLUDED.country_code,
  product_name_en = EXCLUDED.product_name_en,
  editorial_lead_en = EXCLUDED.editorial_lead_en,
  editorial_story_en = EXCLUDED.editorial_story_en,
  translations = EXCLUDED.translations,
  hero_image_path = EXCLUDED.hero_image_path,
  hero_alt_en = EXCLUDED.hero_alt_en,
  travel_guidance = EXCLUDED.travel_guidance,
  planner_stop_duration_mins = EXCLUDED.planner_stop_duration_mins,
  primary_recommendation_id = COALESCE(EXCLUDED.primary_recommendation_id, public.made_in_serbia_products.primary_recommendation_id),
  regional_signature = EXCLUDED.regional_signature,
  updated_at = NOW();

-- 5. Bidirectional cross-links to Montenegro & Croatia recommendations (idempotent)
INSERT INTO public.made_in_serbia_product_recommendations (product_id, recommendation_id, is_primary, display_order)
SELECT
  p.id,
  r.id,
  (r.source_id = 'me-skadar-02'),
  CASE r.source_id
    WHEN 'me-skadar-02' THEN 0
    WHEN 'me-skadar-04' THEN 1
    WHEN 'me-skadar-01' THEN 2
    WHEN 'me-skadar-03' THEN 3
    ELSE 20
  END
FROM public.made_in_serbia_products p
JOIN public.recommendations r ON r.source_id IN ('me-skadar-02', 'me-skadar-04', 'me-skadar-01', 'me-skadar-03') AND r.country_code = 'ME'
WHERE p.slug = 'mim-crmnica-vranac'
ON CONFLICT (product_id, recommendation_id) DO NOTHING;

INSERT INTO public.made_in_serbia_product_recommendations (product_id, recommendation_id, is_primary, display_order)
SELECT
  p.id,
  r.id,
  (r.source_id = 'me-lovcen-03'),
  CASE r.source_id
    WHEN 'me-lovcen-03' THEN 0
    WHEN 'me-lovcen-02' THEN 1
    WHEN 'me-lovcen-01' THEN 2
    WHEN 'me-lovcen-04' THEN 3
    ELSE 20
  END
FROM public.made_in_serbia_products p
JOIN public.recommendations r ON r.source_id IN ('me-lovcen-03', 'me-lovcen-02', 'me-lovcen-01', 'me-lovcen-04') AND r.country_code = 'ME'
WHERE p.slug = 'mim-njegusi-prsut'
ON CONFLICT (product_id, recommendation_id) DO NOTHING;

INSERT INTO public.made_in_serbia_product_recommendations (product_id, recommendation_id, is_primary, display_order)
SELECT
  p.id,
  r.id,
  (r.source_id = 'me-ulcinj-01'),
  CASE r.source_id
    WHEN 'me-ulcinj-01' THEN 0
    WHEN 'me-ulcinj-05' THEN 1
    WHEN 'me-ulcinj-02' THEN 2
    WHEN 'me-boka-04' THEN 3
    ELSE 20
  END
FROM public.made_in_serbia_products p
JOIN public.recommendations r ON r.source_id IN ('me-ulcinj-01', 'me-ulcinj-05', 'me-ulcinj-02', 'me-boka-04') AND r.country_code = 'ME'
WHERE p.slug = 'mim-bar-olive-oil'
ON CONFLICT (product_id, recommendation_id) DO NOTHING;

INSERT INTO public.made_in_serbia_product_recommendations (product_id, recommendation_id, is_primary, display_order)
SELECT
  p.id,
  r.id,
  (r.source_id = 'me-durmitor-05'),
  CASE r.source_id
    WHEN 'me-durmitor-05' THEN 0
    WHEN 'me-durmitor-01' THEN 1
    WHEN 'me-durmitor-03' THEN 2
    WHEN 'me-durmitor-04' THEN 3
    ELSE 20
  END
FROM public.made_in_serbia_products p
JOIN public.recommendations r ON r.source_id IN ('me-durmitor-05', 'me-durmitor-01', 'me-durmitor-03', 'me-durmitor-04') AND r.country_code = 'ME'
WHERE p.slug = 'mim-durmitor-skorup'
ON CONFLICT (product_id, recommendation_id) DO NOTHING;

INSERT INTO public.made_in_serbia_product_recommendations (product_id, recommendation_id, is_primary, display_order)
SELECT
  p.id,
  r.id,
  (r.source_id = 'me-boka-01'),
  CASE r.source_id
    WHEN 'me-boka-01' THEN 0
    WHEN 'me-boka-02' THEN 1
    WHEN 'me-boka-05' THEN 2
    WHEN 'me-budva-02' THEN 3
    ELSE 20
  END
FROM public.made_in_serbia_products p
JOIN public.recommendations r ON r.source_id IN ('me-boka-01', 'me-boka-02', 'me-boka-05', 'me-budva-02') AND r.country_code = 'ME'
WHERE p.slug = 'mim-dobrota-lace'
ON CONFLICT (product_id, recommendation_id) DO NOTHING;

INSERT INTO public.made_in_serbia_product_recommendations (product_id, recommendation_id, is_primary, display_order)
SELECT
  p.id,
  r.id,
  (r.source_id = 'hr-zadar-05'),
  CASE r.source_id
    WHEN 'hr-zadar-05' THEN 0
    WHEN 'hr-zadar-02' THEN 1
    WHEN 'hr-zadar-04' THEN 2
    WHEN 'hr-zadar-01' THEN 3
    ELSE 20
  END
FROM public.made_in_serbia_products p
JOIN public.recommendations r ON r.source_id IN ('hr-zadar-05', 'hr-zadar-02', 'hr-zadar-04', 'hr-zadar-01') AND r.country_code = 'HR'
WHERE p.slug = 'mic-pag-cheese'
ON CONFLICT (product_id, recommendation_id) DO NOTHING;

INSERT INTO public.made_in_serbia_product_recommendations (product_id, recommendation_id, is_primary, display_order)
SELECT
  p.id,
  r.id,
  (r.source_id = 'hr-istria-03'),
  CASE r.source_id
    WHEN 'hr-istria-03' THEN 0
    WHEN 'hr-istria-04' THEN 1
    WHEN 'hr-istria-01' THEN 2
    WHEN 'hr-istria-05' THEN 3
    ELSE 20
  END
FROM public.made_in_serbia_products p
JOIN public.recommendations r ON r.source_id IN ('hr-istria-03', 'hr-istria-04', 'hr-istria-01', 'hr-istria-05') AND r.country_code = 'HR'
WHERE p.slug = 'mic-istria-truffle-oil'
ON CONFLICT (product_id, recommendation_id) DO NOTHING;

INSERT INTO public.made_in_serbia_product_recommendations (product_id, recommendation_id, is_primary, display_order)
SELECT
  p.id,
  r.id,
  (r.source_id = 'hr-dubrovnik-04'),
  CASE r.source_id
    WHEN 'hr-dubrovnik-04' THEN 0
    WHEN 'hr-dubrovnik-03' THEN 1
    WHEN 'hr-dubrovnik-05' THEN 2
    WHEN 'hr-dubrovnik-01' THEN 3
    ELSE 20
  END
FROM public.made_in_serbia_products p
JOIN public.recommendations r ON r.source_id IN ('hr-dubrovnik-04', 'hr-dubrovnik-03', 'hr-dubrovnik-05', 'hr-dubrovnik-01') AND r.country_code = 'HR'
WHERE p.slug = 'mic-peljesac-dingac'
ON CONFLICT (product_id, recommendation_id) DO NOTHING;

INSERT INTO public.made_in_serbia_product_recommendations (product_id, recommendation_id, is_primary, display_order)
SELECT
  p.id,
  r.id,
  (r.source_id = 'hr-split-04'),
  CASE r.source_id
    WHEN 'hr-split-04' THEN 0
    WHEN 'hr-split-01' THEN 1
    WHEN 'hr-split-02' THEN 2
    WHEN 'hr-split-03' THEN 3
    ELSE 20
  END
FROM public.made_in_serbia_products p
JOIN public.recommendations r ON r.source_id IN ('hr-split-04', 'hr-split-01', 'hr-split-02', 'hr-split-03') AND r.country_code = 'HR'
WHERE p.slug = 'mic-brac-stone'
ON CONFLICT (product_id, recommendation_id) DO NOTHING;

INSERT INTO public.made_in_serbia_product_recommendations (product_id, recommendation_id, is_primary, display_order)
SELECT
  p.id,
  r.id,
  (r.source_id = 'hr-zagreb-01'),
  CASE r.source_id
    WHEN 'hr-zagreb-01' THEN 0
    WHEN 'hr-zagreb-05' THEN 1
    WHEN 'hr-zagreb-02' THEN 2
    WHEN 'hr-zagreb-04' THEN 3
    ELSE 20
  END
FROM public.made_in_serbia_products p
JOIN public.recommendations r ON r.source_id IN ('hr-zagreb-01', 'hr-zagreb-05', 'hr-zagreb-02', 'hr-zagreb-04') AND r.country_code = 'HR'
WHERE p.slug = 'mic-pag-lace-licitar'
ON CONFLICT (product_id, recommendation_id) DO NOTHING;

COMMIT;
