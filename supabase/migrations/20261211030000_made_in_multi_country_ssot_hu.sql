-- ============================================================================
-- IDEMO MULTI-COUNTRY ARTISAN HERITAGE SSOT — MADE IN HUNGARY (HU)
-- Migration: 20261211030000_made_in_multi_country_ssot_hu.sql
-- Governance: Principles 30, 36, 38, 39, 40
-- Notes:
--   - Additive, idempotent migration extending public.made_in_serbia_producers
--     and public.made_in_serbia_products for Hungary (country_code = 'HU').
--   - Preserves all existing IDEMO Serbia (RS), Montenegro (ME), and Croatia (HR)
--     rows untouched.
--   - Seeds 5 Made in Hungary canonical regional craft traditions with full
--     6-language translations and 20 bidirectional recommendation cross-links.
-- ============================================================================

BEGIN;

-- 1. Ensure additive country_code & regional_signature columns exist (idempotent)
ALTER TABLE public.made_in_serbia_producers
  ADD COLUMN IF NOT EXISTS country_code VARCHAR(8) NOT NULL DEFAULT 'RS' REFERENCES public.countries(code) ON UPDATE CASCADE;
ALTER TABLE public.made_in_serbia_products
  ADD COLUMN IF NOT EXISTS country_code VARCHAR(8) NOT NULL DEFAULT 'RS' REFERENCES public.countries(code) ON UPDATE CASCADE,
  ADD COLUMN IF NOT EXISTS regional_signature BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_made_in_serbia_producers_country_code ON public.made_in_serbia_producers (country_code);
CREATE INDEX IF NOT EXISTS idx_made_in_serbia_products_country_code ON public.made_in_serbia_products (country_code);

-- 2. Expand origin_region_code check constraint additively to support RS + ME + HR + HU regions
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
      'boka_kotor', 'budva_coast', 'budva_riviera', 'lovcen_cetinje', 'durmitor_north', 'skadar_podgorica', 'ulcinj_bar',
      'dubrovnik_south', 'split_dalmatia', 'istria_rovinj', 'zagreb_continental', 'kvarner_opatija', 'zadar_plitvice',
      'budapest_danube', 'balaton_tihany', 'tokaj_northeast', 'eger_bukk', 'pecs_villany', 'gyor_pannonhalma'
    )
  );

-- 3. Seed 5 Hungary (HU) editorial origin producers (maker_verified = FALSE)
INSERT INTO public.made_in_serbia_producers (
  slug, country_code, maker_name, maker_verified, origin_locality, origin_service_area_id, origin_region_code, publication_status
) VALUES
  (
    'origin-mih-tokaji-aszu',
    'HU',
    NULL,
    FALSE,
    'Tokaj & Mád Volcanic Slopes',
    (SELECT id FROM public.service_areas WHERE name_en = 'Tokaj & Zemplén Wine Country' AND country_code = 'HU' LIMIT 1),
    'tokaj_northeast',
    'published'
  ),
  (
    'origin-mih-herend-zsolnay-porcelain',
    'HU',
    NULL,
    FALSE,
    'Pécs Zsolnay Quarter & Transdanubia',
    (SELECT id FROM public.service_areas WHERE name_en = 'Pécs & Villány South' AND country_code = 'HU' LIMIT 1),
    'pecs_villany',
    'published'
  ),
  (
    'origin-mih-szeged-kalocsa-paprika',
    'HU',
    NULL,
    FALSE,
    'Great Hungarian Plain & Northern Market Halls',
    (SELECT id FROM public.service_areas WHERE name_en = 'Eger, Bükk & Hortobágy' AND country_code = 'HU' LIMIT 1),
    'eger_bukk',
    'published'
  ),
  (
    'origin-mih-matyo-kalocsa-embroidery',
    'HU',
    NULL,
    FALSE,
    'Budapest Folk Guilds & Northern Villages',
    (SELECT id FROM public.service_areas WHERE name_en = 'Budapest & Danube Bend' AND country_code = 'HU' LIMIT 1),
    'budapest_danube',
    'published'
  ),
  (
    'origin-mih-pannonhalma-lavender-palinka',
    'HU',
    NULL,
    FALSE,
    'Pannonhalma Abbey Hill & Transdanubian Orchards',
    (SELECT id FROM public.service_areas WHERE name_en = 'Győr, Pannonhalma & Sopron' AND country_code = 'HU' LIMIT 1),
    'gyor_pannonhalma',
    'published'
  )
ON CONFLICT (slug) DO UPDATE SET
  country_code = EXCLUDED.country_code,
  origin_locality = EXCLUDED.origin_locality,
  origin_service_area_id = COALESCE(EXCLUDED.origin_service_area_id, public.made_in_serbia_producers.origin_service_area_id),
  origin_region_code = EXCLUDED.origin_region_code,
  updated_at = NOW();

-- 4. Seed 5 Hungary (HU) canonical artisan products with 6-language translations
INSERT INTO public.made_in_serbia_products (
  producer_id, country_code, slug, product_name_en, editorial_lead_en, editorial_story_en,
  translations, hero_image_path, hero_alt_en, travel_guidance, planner_stop_duration_mins,
  primary_recommendation_id, regional_signature, publication_status
) VALUES
  (
    (SELECT id FROM public.made_in_serbia_producers WHERE slug = 'origin-mih-tokaji-aszu' LIMIT 1),
    'HU',
    'mih-tokaji-aszu',
    'Tokaji Aszú Noble-Rot Wine (PDO)',
    'World-first classified wine region (1737) crafting amber Furmint Aszú in centuries-old volcanic tuff cellars.',
    'Where the Bodrog and Tisza rivers meet beneath Zemplén’s volcanic slopes, autumn river mists foster Botrytis cinerea ("noble rot") on late-harvested Furmint and Hárslevelű grapes. Hand-picked berry by berry and aged in narrow Gönc oak casks inside dark rhyolite-tuff cellars coated with Cladosporium cellare cellar mold, Tokaji Aszú balances electric volcanic acidity with honeyed apricot depth.',
    '{"en":{"productName":"Tokaji Aszú Noble-Rot Wine (PDO)","originPlace":"Tokaj & Mád Volcanic Slopes","originRegionLabel":"Tokaj & Zemplén Wine Country","editorialLead":"World-first classified wine region (1737) crafting amber Furmint Aszú in centuries-old volcanic tuff cellars.","editorialStory":"Where the Bodrog and Tisza rivers meet beneath Zemplén’s volcanic slopes, autumn river mists foster Botrytis cinerea (\"noble rot\") on late-harvested Furmint and Hárslevelű grapes. Hand-picked berry by berry and aged in narrow Gönc oak casks inside dark rhyolite-tuff cellars coated with Cladosporium cellare cellar mold, Tokaji Aszú balances electric volcanic acidity with honeyed apricot depth.","primaryLinkLabel":"Explore Tokaj Historic Volcanic Cellars"},"sr":{"productName":"Tokajski Asu — vino plemenite plesni (ZOI)","originPlace":"Tokaj i vulkanske padine Mada","originRegionLabel":"Tokaj i vinski Zemplen","editorialLead":"Prva klasifikovana vinska regija na svetu (1737), poznata po ćilibarnom Furmint Asuu iz podruma od vulkanskog tufa.","editorialStory":"Na sastavu reka Bodrog i Tise pod vulkanskim padinama Zemplena, jesenje magle stvaraju plemenitu plesan na kasno branim bobicama Furminta i Haršlevelija. Ručno brane bobica po bobica i odležavane u hrastovim buradima iz Genca u tamnim podrumima od tufa, daju vino izrazite svežine i raskošnih nota kajsije i meda.","primaryLinkLabel":"Istraži istorijske podrume Tokaja"},"es":{"productName":"Vino Tokaji Aszú de Podredumbre Noble (DOP)","originPlace":"Tokaj y Laderas Volcánicas de Mád","originRegionLabel":"Tokaj y Región Vinícola de Zemplén","editorialLead":"La primera región vinícola clasificada del mundo (1737), famosa por su Aszú ámbar envejecido en bodegas de toba volcánica.","editorialStory":"Donde confluyen los ríos Bodrog y Tisza bajo las laderas volcánicas de Zemplén, las brumas otoñales favorecen la botrytis noble en uvas Furmint y Hárslevelű. Vendimiadas baya a baya y criadas en barricas de roble Gönc en bodegas excavadas en toba, ofrecen un equilibrio extraordinario de acidez mineral y miel de albaricoque.","primaryLinkLabel":"Explorar bodegas volcánicas de Tokaj"},"de":{"productName":"Tokaji Aszú Edelsüßwein (g.U.)","originPlace":"Tokaj & Vulkanhänge von Mád","originRegionLabel":"Tokaj & Zemplén-Weinland","editorialLead":"Weltweit erste klassifizierte Weinregion (1737) – bernsteinfarbener Furmint Aszú aus jahrhundertealten Tuffsteinkellern.","editorialStory":"Am Zusammenfluss von Bodrog und Theiß begünstigen Herbstnebel die Edelfäule Botrytis cinerea auf spätreifen Furmint- und Hárslevelű-Trauben. Beere für Beere handverlesen und in Gönc-Eichenfässern in dunklen Rhyolith-Tuffkellern gereift, vereint Tokaji Aszú lebendige vulkanische Säure mit Honig- und Aprikosennoten.","primaryLinkLabel":"Historische Weinkeller von Tokaj entdecken"},"ru":{"productName":"Токайский Асу — вино благородной плесени (PDO)","originPlace":"Токай и вулканические склоны Мада","originRegionLabel":"Токай и винодельни Земплена","editorialLead":"Первый в мире классифицированный винный регион (1737) — янтарный Асу из вековых туфовых погребов.","editorialStory":"У слияния рек Бодрог и Тиса осенние туманы формируют благородную плесень на ягодах Фурминта и Харшлевелю. Собранные вручную по одной ягоде и выдержанные в дубовых бочках из Гёнца в тёмных погребах из вулканического туфа, вина Токай Асу соединяют живую кислотность с медово-абрикосовой глубиной.","primaryLinkLabel":"Открыть исторические погреба Токая"},"zh":{"productName":"托卡伊贵腐甜酒 Tokaji Aszú（EU PDO）","originPlace":"托卡伊与马德火山坡","originRegionLabel":"托卡伊与泽姆普伦酒乡","editorialLead":"世界首个法定分级产区（1737年），在百年火山凝灰岩酒窖中陈酿的琥珀色贵腐佳酿。","editorialStory":"在泽姆普伦火山坡下的博德罗格河与蒂萨河交汇处，秋季晨雾为晚收的 Furmint 与 Hárslevelű 葡萄带来珍贵贵腐菌。逐粒手工采摘并置入火山岩洞的橡木桶中陈年，成就了兼具凛冽火山酸度与蜂蜜杏脯层次的传奇甜酒。","primaryLinkLabel":"探索托卡伊历史火山酒窖"}}'::jsonb,
    '/media/made-in-hungary/tokaji_aszu_cellar.jpg',
    'Golden-amber Hungarian Tokaji Aszu dessert wine poured into a tulip tasting glass beside a traditional 500ml bottle and volcanic stone cellar cask in Tokaj',
    '[{"id":"tg-hu-tokaji-liquids","kind":"liquids_carry_on","verifiedSource":"EU & ICAO aviation security liquid regulations (100 ml cabin limit; checked baggage protective sleeves)","text":{"en":"Bottles over 100 ml (Tokaji Aszú is traditionally bottled in 500 ml) must travel in checked luggage using wine-bottle protectors, unless purchased after airport security. EU travelers face no intra-EU personal duty limit; non-EU visitors should verify home-country wine allowances.","sr":"Boce preko 100 ml (Tokajski Asu je tradicionalno u boci od 500 ml) moraju u predati prtljag u zaštitnoj ambalaži. Putnici van EU treba da provere dozvoljenu količinu vina pri povratku.","es":"Las botellas de más de 100 ml (el Tokaji Aszú viene en formato tradicional de 500 ml) deben viajar en equipaje facturado con funda protectora. Compruebe las franquicias aduaneras fuera de la UE.","de":"Flaschen über 100 ml (Tokaji Aszú wird traditionell in 500 ml abgefüllt) gehören gut gepolstert ins Aufgabegepäck. Reisende außerhalb der EU sollten nationale Freimengen prüfen.","ru":"Бутылки объёмом свыше 100 мл (Токайский Асу традиционно разливается в 500 мл) перевозятся в сдаваемом багаже в защитном чехле. Для стран вне ЕС проверьте норму провоза вина.","zh":"超过 100 毫升的瓶装酒（托卡伊 Aszú 传统规格为 500 毫升）须加装防震保护套放入托运行李；前往非欧盟国家请确认个人免税红酒额度。"}}]'::jsonb,
    45,
    (SELECT id FROM public.recommendations WHERE source_id = 'hu-tokaj-01' AND country_code = 'HU' LIMIT 1),
    TRUE,
    'published'
  ),
  (
    (SELECT id FROM public.made_in_serbia_producers WHERE slug = 'origin-mih-herend-zsolnay-porcelain' LIMIT 1),
    'HU',
    'mih-herend-zsolnay-porcelain',
    'Zsolnay Eosin & Herend Hand-Painted Porcelain',
    'Iridescent metallic-green Zsolnay eosin glaze and luminous Herend hand-painted porcelain—icons of Hungarian decorative art.',
    'Hungary’s porcelain legacy spans two distinct masterpieces: Pécs’s Zsolnay manufactory, celebrated since 1853 for iridescent eosin glazes and weatherproof pyrogranite roof tiles crowning Central Europe’s Art Nouveau landmarks, and Herend’s delicate hard-paste porcelain hand-painted with botanical motifs since 1826. Each studio piece carries an authentic underglaze manufactory stamp.',
    '{"en":{"productName":"Zsolnay Eosin & Herend Hand-Painted Porcelain","originPlace":"Pécs Zsolnay Quarter & Transdanubia","originRegionLabel":"Pécs & Villány South","editorialLead":"Iridescent metallic-green Zsolnay eosin glaze and luminous Herend hand-painted porcelain—icons of Hungarian decorative art.","editorialStory":"Hungary’s porcelain legacy spans two distinct masterpieces: Pécs’s Zsolnay manufactory, celebrated since 1853 for iridescent eosin glazes and weatherproof pyrogranite roof tiles crowning Central Europe’s Art Nouveau landmarks, and Herend’s delicate hard-paste porcelain hand-painted with botanical motifs since 1826. Each studio piece carries an authentic underglaze manufactory stamp.","primaryLinkLabel":"Explore Pécs Zsolnay Cultural Quarter"},"sr":{"productName":"Zsolnay eozin keramika i Herend ručno oslikani porcelan","originPlace":"Pečuj (Zsolnay kvart) i Zadunavlje","originRegionLabel":"Pečuj i Vilanjski jug","editorialLead":"Prelivajuća zeleno-zlatna Zsolnay eozin glazura i delikatni ručno oslikani porcelan — simboli mađarske primenjene umetnosti.","editorialStory":"Mađarsko porcelansko nasleđe spaja dve slavne manufakture: pečujski Zsolnay, od 1853. čuven po eozin glazuri i pirogranitnim krovovima secesije, i Herend, čiji se fini porcelan od 1826. ručno oslikava botaničkim motivima. Svaki autentični komad nosi pečat manufakture.","primaryLinkLabel":"Istraži Zsolnay kulturni kvart u Pečuju"},"es":{"productName":"Cerámica Eosina Zsolnay y Porcelana Pintada de Herend","originPlace":"Barrio Zsolnay de Pécs y Transdanubia","originRegionLabel":"Pécs y Sur de Villány","editorialLead":"Esmalte metálico iridiscente Zsolnay y porcelana pintada a mano de Herend, iconos del arte decorativo húngaro.","editorialStory":"El legado cerámico de Hungría une dos hitos: la manufactura Zsolnay de Pécs, célebre desde 1853 por su esmalte eosina y tejas de pirogranito modernistas, y la delicada porcelana de Herend pintada a mano desde 1826.","primaryLinkLabel":"Explorar el Barrio Cultural Zsolnay"},"de":{"productName":"Zsolnay-Eosin & Handbemaltes Herend-Porzellan","originPlace":"Zsolnay-Viertel Pécs & Transdanubien","originRegionLabel":"Pécs & Villány-Süden","editorialLead":"Schimmernde metallische Zsolnay-Eosinglasur und feines handbemaltes Herend-Porzellan – Ikonen ungarischer Kunst.","editorialStory":"Ungarns Porzellantradition vereint zwei berühmte Manufakturen: Zsolnay in Pécs, seit 1853 für Eosinglasuren und Jugendstil-Pyrogranitdächer bekannt, sowie Herend, wo seit 1826 zartes Hartporzellan mit botanischen Dekoren von Hand bemalt wird.","primaryLinkLabel":"Zsolnay-Kulturviertel in Pécs entdecken"},"ru":{"productName":"Эозиновая керамика Жолнаи и фарфор Херенд","originPlace":"Квартал Жолнаи в Пече и Задунавье","originRegionLabel":"Печ и винный край Виллань","editorialLead":"Переливчатая эозиновая глазурь Жолнаи и тонкий фарфор Херенд ручной росписи — вершины венгерского искусства.","editorialStory":"Фарфоровое наследие Венгрии объединяет две легендарные мануфактуры: печскую Zsolnay (с 1853 года), прославленную эозином и черепицей стиля модерн, и Herend (с 1826 года) с изысканной ручной росписью.","primaryLinkLabel":"Открыть культурный квартал Жолнаи"},"zh":{"productName":"乔尔瑙伊虹彩釉瓷与赫伦德手绘瓷器","originPlace":"佩奇乔尔瑙伊艺术区与外多瑙河","originRegionLabel":"佩奇与维拉尼南部","editorialLead":"泛着金属绿金光泽的乔尔瑙伊 Eosin 虹彩釉与温润典雅的赫伦德手绘硬质瓷，代表匈牙利工艺美术巅峰。","editorialStory":"匈牙利瓷器艺术凝聚两大百年名窑：1853年创立于佩奇的 Zsolnay 以独门 Eosin 虹彩釉与新艺术屋顶彩瓦闻名中欧；1826年创立的 Herend 则以细腻的手绘植物与蝴蝶纹样蜚声世界。","primaryLinkLabel":"探索佩奇乔尔瑙伊文化区"}}'::jsonb,
    '/media/made-in-hungary/zsolnay_herend_porcelain.jpg',
    'Iridescent emerald-gold Hungarian Zsolnay eosin ceramic vase beside a fine hand-painted porcelain teacup on warm limestone in sunlit atelier light',
    '[{"id":"tg-hu-porcelain-packing","kind":"fragile_packing","verifiedSource":"Airline cabin fragile-item guidance & EU VAT refund thresholds for non-EU residents","text":{"en":"Carry fine hand-painted porcelain or Zsolnay eosin pieces in padded cabin luggage rather than checked bags. Non-EU visitors may ask participating authorized boutiques for a Global Blue / Tax-Free form when spending above Hungary’s statutory VAT refund threshold.","sr":"Ručno oslikani porcelan i Zsolnay eozin keramiku nosite dobro zaštićene u ručnom prtljagu. Posetioci van EU mogu zatražiti Tax-Free obrazac u ovlašćenim prodavnicama iznad zakonskog praga.","es":"Lleve la porcelana pintada a mano y las piezas Zsolnay de eosina protegidas en el equipaje de mano. Los visitantes de fuera de la UE pueden solicitar formulario Tax-Free en boutiques adheridas.","de":"Handbemaltes Porzellan und Zsolnay-Eosin-Stücke stets gut gepolstert im Handgepäck transportieren. Reisende außerhalb der EU können in teilnehmenden Boutiquen Tax-Free-Belege anfordern.","ru":"Фарфор ручной росписи и керамику Жолнаи с эозиновой глазурью лучше перевозить в ручной клади в мягкой упаковке. Гости из стран вне ЕС могут оформить Tax-Free в официальных бутиках.","zh":"手绘瓷器与乔尔瑙伊虹彩釉瓷建议采用缓冲礼盒随身携带登机；非欧盟旅客在授权专柜消费满法定门槛可索取退税单。"}}]'::jsonb,
    40,
    (SELECT id FROM public.recommendations WHERE source_id = 'hu-pecs-02' AND country_code = 'HU' LIMIT 1),
    TRUE,
    'published'
  ),
  (
    (SELECT id FROM public.made_in_serbia_producers WHERE slug = 'origin-mih-szeged-kalocsa-paprika' LIMIT 1),
    'HU',
    'mih-szeged-kalocsa-paprika',
    'Kalocsa & Szeged Noble Sweet Paprika (PDO)',
    'Sun-ripened, stone-milled Hungarian crimson paprika carrying EU PDO protection for velvety sweetness and natural colour.',
    'Harvested in early autumn across Hungary’s sun-drenched plains, crimson paprika pods are braided into garlands to dry slowly before stone-milling into fragrant Édesnemes (noble sweet) or Csemege grades. Authentic Hungarian PDO paprika owes its ruby glow and floral aroma to high natural pigment—never artificial dye—and transforms goulash, paprikash, and fisherman’s soup.',
    '{"en":{"productName":"Kalocsa & Szeged Noble Sweet Paprika (PDO)","originPlace":"Great Hungarian Plain & Northern Market Halls","originRegionLabel":"Eger, Bükk & Hortobágy","editorialLead":"Sun-ripened, stone-milled Hungarian crimson paprika carrying EU PDO protection for velvety sweetness and natural colour.","editorialStory":"Harvested in early autumn across Hungary’s sun-drenched plains, crimson paprika pods are braided into garlands to dry slowly before stone-milling into fragrant Édesnemes (noble sweet) or Csemege grades. Authentic Hungarian PDO paprika owes its ruby glow and floral aroma to high natural pigment—never artificial dye—and transforms goulash, paprikash, and fisherman’s soup.","primaryLinkLabel":"Explore Budapest Great Market Hall"},"sr":{"productName":"Kaločka i segedinska plemenita slatka paprika (ZOI)","originPlace":"Velika mađarska ravnica i istorijske pijace","originRegionLabel":"Eger, Bik i Hortobađ","editorialLead":"Na suncu dozrela, na kamenu mlevena crvena paprika sa EU ZOI zaštitom, baršunaste slatkoće i duboke boje.","editorialStory":"Ubrana u ranu jesen na sunčanim ravnicama Mađarske, crvena paprika se niže u vence i sporo suši pre mlevenja u aromatične klase Édesnemes (plemenito slatka) ili Csemege. Svoju rubin boju i miris duguje prirodnom pigmentu — osnovi svakog pravog gulaša i paprikaša.","primaryLinkLabel":"Istraži Veliku pijacu u Budimpešti"},"es":{"productName":"Pimentón Dulce Noble de Kalocsa y Szeged (DOP)","originPlace":"Gran Llanura Húngara y Mercados Históricos","originRegionLabel":"Eger, Bükk y Hortobágy","editorialLead":"Pimentón carmesí madurado al sol y molido en piedra con DOP europea, célebre por su dulzor aterciopelado.","editorialStory":"Cosechado a principios de otoño en las llanuras soleadas de Hungría, el pimiento rojo se seca lentamente en ristras antes de molerse en categorías Édesnemes (dulce noble). Su brillo rubí natural es el alma del gulash y el paprikash.","primaryLinkLabel":"Explorar el Mercado Central de Budapest"},"de":{"productName":"Edelsüßer Kalocsa- & Szeged-Paprika (g.U.)","originPlace":"Große Ungarische Tiefebene & Markthallen","originRegionLabel":"Eger, Bükk & Hortobágy","editorialLead":"Sonnengereifter, steingemahlener ungarischer Paprika mit EU-g.U.-Schutz für samtige Süße und leuchtendes Rubinrot.","editorialStory":"Im Frühherbst geerntet und in Zöpfen schonend getrocknet, wird ungarischer Gewürzpaprika zu feinem Édesnemes (Edelsüß) gemahlen. Sein intensives Aroma und natürliches Pigment verleihen Gulasch und Paprikasch ihre unverwechselbare Tiefe.","primaryLinkLabel":"Große Markthalle Budapest entdecken"},"ru":{"productName":"Благородная сладкая паприка Калочи и Сегеда (PDO)","originPlace":"Великая Венгерская равнина и исторические рынки","originRegionLabel":"Эгер, Бюкк и Хортобадь","editorialLead":"Созревшая на солнце, смолотая на жерновах рубиновая паприка со статусом EU PDO — бархатная сладость и чистый аромат.","editorialStory":"Собранные ранней осенью стручки связывают в гирлянды для медленной сушки, а затем мелют в ароматный сорт Édesnemes. Насыщенный природный пигмент и цветочная сладость делают её сердцем венгерского гуляша и паприкаша.","primaryLinkLabel":"Открыть Центральный рынок Будапешта"},"zh":{"productName":"考洛乔与塞格德贵族甜椒粉（EU PDO）","originPlace":"匈牙利大平原与历史市集大厅","originRegionLabel":"埃格尔、比克山与霍尔托巴吉","editorialLead":"阳光熟透、石磨细研的欧盟地理标志红甜椒粉，兼具天鹅绒般甘甜与天然宝石红光泽。","editorialStory":"初秋采收的红椒串成花环自然风干，再经石磨研成 Édesnemes（贵族甜）等传统等级。凭借极高的天然色素与花果香气，它是正宗匈牙利炖牛肉与红椒鸡不可或缺的灵魂。","primaryLinkLabel":"探索布达佩斯中央大市场"}}'::jsonb,
    '/media/made-in-hungary/kalocsa_szeged_paprika.jpg',
    'Vibrant ruby-red stone-milled Hungarian noble sweet paprika in a handmade ceramic bowl beside braided sun-dried red paprika pods and linen sack on rustic oak',
    '[{"id":"tg-hu-paprika-customs","kind":"storage_heat","verifiedSource":"Standard international air-baggage spice & agricultural declaration guidance","text":{"en":"Choose factory-sealed tins or airtight foil pouches of ground PDO paprika (rather than loose raw dried pods with seeds) for effortless passage through international customs and to protect the vibrant colour from sunlight.","sr":"Birajte fabrički zatvorene limenke ili hermetičke kesice mlevene ZOI paprike (umesto celih suvih paprika sa semenom) radi lakšeg prolaza carine i očuvanja arome i boje.","es":"Elija latas selladas de fábrica o sobres herméticos de pimentón molido DOP (mejor que vainas secas enteras con semillas) para pasar aduanas sin problemas y conservar su aroma.","de":"Wählen Sie werkseitig versiegelte Dosen oder lichtdichte Beutel mit gemahlenem g.U.-Paprika (statt ganzer getrockneter Schoten mit Kernen) für problemlose Zollkontrollen und volles Aroma.","ru":"Выбирайте фабрично запечатанные жестяные банки или фольгированные пакеты с молотой паприкой PDO (а не целые стручки с семенами) для беспрепятственного прохождения таможни и сохранности аромата.","zh":"建议选购原厂密封铁罐或避光铝箔袋装的 PDO 甜椒粉（而非带籽的整颗干辣椒），既利于海关快速通关，也能完好锁住色泽与香气。"}}]'::jsonb,
    25,
    (SELECT id FROM public.recommendations WHERE source_id = 'hu-budapest-04' AND country_code = 'HU' LIMIT 1),
    TRUE,
    'published'
  ),
  (
    (SELECT id FROM public.made_in_serbia_producers WHERE slug = 'origin-mih-matyo-kalocsa-embroidery' LIMIT 1),
    'HU',
    'mih-matyo-kalocsa-embroidery',
    'Matyó & Kalocsa Folk Embroidery (UNESCO)',
    'UNESCO-inscribed hand-stitched floral linen and cotton textiles alive with crimson Matyó roses and sunlit Kalocsa motifs.',
    'Inscribed on UNESCO’s Representative List of the Intangible Cultural Heritage of Humanity, Matyó folk embroidery grew around Mezőkövesd in northern Hungary, distinguished by lush overlapping roses stitched in crimson, cobalt, and gold. Alongside Kalocsa’s floral needlework and Hollókő’s Palóc weaving, genuine hand-embroidered table runners and blouses remain living heirlooms crafted by certified folk-art masters.',
    '{"en":{"productName":"Matyó & Kalocsa Folk Embroidery (UNESCO)","originPlace":"Budapest Folk Guilds & Northern Villages","originRegionLabel":"Budapest & Danube Bend","editorialLead":"UNESCO-inscribed hand-stitched floral linen and cotton textiles alive with crimson Matyó roses and sunlit Kalocsa motifs.","editorialStory":"Inscribed on UNESCO’s Representative List of the Intangible Cultural Heritage of Humanity, Matyó folk embroidery grew around Mezőkövesd in northern Hungary, distinguished by lush overlapping roses stitched in crimson, cobalt, and gold. Alongside Kalocsa’s floral needlework and Hollókő’s Palóc weaving, genuine hand-embroidered table runners and blouses remain living heirlooms crafted by certified folk-art masters.","primaryLinkLabel":"Explore Hollókő UNESCO Living Village"},"sr":{"productName":"Matjo i kaločki narodni vez (UNESCO)","originPlace":"Budimpeštanski cehovi i severna sela","originRegionLabel":"Budimpešta i Okuka Dunava","editorialLead":"Ručno vezeni laneni tekstil sa UNESCO liste nematerijalnog nasleđa, prepoznatljiv po cvetnim ružama i živim bojama.","editorialStory":"Upisan na UNESCO listu nematerijalne kulturne baštine, Matjo vez iz severne Mađarske prepoznatljiv je po raskošnim crvenim ružama i gustim cvetnim šarama. Uz kaločki vez i paločko tkanje iz Holokea, autentični ručno vezeni stolnjaci ostaju trajno porodično nasleđe.","primaryLinkLabel":"Istraži UNESCO selo Holoke"},"es":{"productName":"Bordado Popular Matyó y Kalocsa (UNESCO)","originPlace":"Gremios de Budapest y Pueblos del Norte","originRegionLabel":"Budapest y Curva del Danubio","editorialLead":"Textiles de lino bordados a mano declarados Patrimonio UNESCO, célebres por sus rosas carmesí y motivos florales.","editorialStory":"Inscrito por la UNESCO como Patrimonio Cultural Inmaterial, el bordado Matyó del norte de Hungría deslumbra por sus densas rosas en carmesí, cobalto y oro. Junto a la labor floral de Kalocsa y el tejido de Hollókő, representa un legado vivo.","primaryLinkLabel":"Explorar el pueblo UNESCO de Hollókő"},"de":{"productName":"Matyó- & Kalocsa-Volksstickerei (UNESCO)","originPlace":"Budapester Kunsthandwerk & Nordungarn","originRegionLabel":"Budapest & Donauknie","editorialLead":"UNESCO-geschützte handgestickte Leinenkunst mit leuchtenden Matyó-Rosen und floralen Kalocsa-Motiven.","editorialStory":"Die auf der UNESCO-Liste des immateriellen Kulturerbes verzeichnete Matyó-Stickerei besticht durch dichte Rosen in Karminrot, Kobaltblau und Gold. Gemeinsam mit Kalocsa-Stickereien und Webkunst aus Hollókő bewahrt sie lebendige Handwerkstradition.","primaryLinkLabel":"UNESCO-Dorf Hollókő entdecken"},"ru":{"productName":"Народная вышивка Матьо и Калочи (ЮНЕСКО)","originPlace":"Ремесленные гильдии Будапешта и северные сёла","originRegionLabel":"Будапешт и Излучина Дуная","editorialLead":"Ручная вышивка по льну из списка нематериального наследия ЮНЕСКО — пышные розы Матьо и цветочные узоры Калочи.","editorialStory":"Включённая в список ЮНЕСКО вышивка Матьо славится плотными алыми розами и насыщенными цветочными орнаментами на натуральном льне. Наряду с традициями Калочи и Холлокё, подлинные ручные работы остаются ценными семейными реликвиями.","primaryLinkLabel":"Открыть деревню ЮНЕСКО Холлокё"},"zh":{"productName":"马乔与考洛乔民间刺绣（UNESCO 非遗）","originPlace":"布达佩斯手工艺行会与北部村落","originRegionLabel":"布达佩斯与多瑙河弯","editorialLead":"列入联合国教科文组织非遗名录的手工亚麻刺绣，以浓郁绯红玫瑰与明快花卉纹样著称。","editorialStory":"源于匈牙利北部的马乔刺绣以层叠饱满的绯红、钴蓝与金黄玫瑰闻名，与考洛乔花卉刺绣及霍洛克传统织布共同构成匈牙利活态民间工艺瑰宝。","primaryLinkLabel":"探索霍洛克世界遗产古村"}}'::jsonb,
    '/media/made-in-hungary/matyo_kalocsa_embroidery.jpg',
    'Hand-stitched Hungarian Matyo and Kalocsa floral embroidery on crisp natural white linen featuring crimson roses, cobalt petals, and embroidery hoop in daylight',
    '[{"id":"tg-hu-embroidery-pack","kind":"fragile_packing","verifiedSource":"Museum textile care & international air travel best practices","text":{"en":"Hand-embroidered linen folds flat and feather-light in any cabin bag—no customs restrictions apply. Wash gently in cool water and iron on the reverse side to preserve vibrant cotton thread colours.","sr":"Ručno vezeni lan lako i lagano se pakuje u ručni prtljag bez carinskih ograničenja. Perite nežno u mlakoj vodi i peglajte sa naličja radi očuvanja boja konca.","es":"El lino bordado a mano viaja ligero y plano en cualquier equipaje de mano sin restricciones aduaneras. Lávelo en agua fría y plánchelo del revés para cuidar los colores.","de":"Handbesticktes Leinen reist federleicht und knitterarm im Handgepäck ohne Zollauflagen. Schonend kühl waschen und von links bügeln, damit die Farben lange leuchten.","ru":"Лён с ручной вышивкой почти не занимает места в ручной клади и не требует декларирования. Стирайте бережно в прохладной воде и гладьте с изнанки.","zh":"手绣亚麻织品轻便易折叠，可无障碍随身携带登机。日常请冷水轻柔手洗并从反面低温熨烫，以保持彩线光泽。"}}]'::jsonb,
    30,
    (SELECT id FROM public.recommendations WHERE source_id = 'hu-eger-05' AND country_code = 'HU' LIMIT 1),
    TRUE,
    'published'
  ),
  (
    (SELECT id FROM public.made_in_serbia_producers WHERE slug = 'origin-mih-pannonhalma-lavender-palinka' LIMIT 1),
    'HU',
    'mih-pannonhalma-lavender-palinka',
    'Pannonhalma Abbey Botanicals & Fruit Pálinka (PGI)',
    'Millennial Benedictine lavender distillations and 100% pure Hungarian orchard fruit Pálinka (EU PGI), crafted without added sugar.',
    'For over a thousand years, Benedictine monks on Pannonhalma’s hillside have cultivated medicinal herbs, lavender fields, and vineyards alongside Transdanubian apricot, plum, and sour-cherry orchards. Under strict Hungarian and EU PGI law, authentic Pálinka must be distilled solely from 100% Hungarian-grown fruit—never neutral grain spirit or sugar—resulting in crystalline, orchard-pure aromatics.',
    '{"en":{"productName":"Pannonhalma Abbey Botanicals & Fruit Pálinka (PGI)","originPlace":"Pannonhalma Abbey Hill & Transdanubian Orchards","originRegionLabel":"Győr, Pannonhalma & Sopron","editorialLead":"Millennial Benedictine lavender distillations and 100% pure Hungarian orchard fruit Pálinka (EU PGI), crafted without added sugar.","editorialStory":"For over a thousand years, Benedictine monks on Pannonhalma’s hillside have cultivated medicinal herbs, lavender fields, and vineyards alongside Transdanubian apricot, plum, and sour-cherry orchards. Under strict Hungarian and EU PGI law, authentic Pálinka must be distilled solely from 100% Hungarian-grown fruit—never neutral grain spirit or sugar—resulting in crystalline, orchard-pure aromatics.","primaryLinkLabel":"Explore Pannonhalma Abbey Distillery & Winery"},"sr":{"productName":"Biljni ekstrakti opatije Panonhalma i voćna palinka (ZGO)","originPlace":"Brdo Panonhalma i zadunavski voćnjaci","originRegionLabel":"Đer, Panonhalma i Šopron","editorialLead":"Hiljadugodišnja benediktinska tradicija lavande i 100% čista mađarska voćna palinka (EU ZGO) bez dodatog šećera.","editorialStory":"Više od hiljadu godina benediktinci na brdu Panonhalma gaje lekovito bilje, polja lavande i vinograde. Prema strogom zakonu o geografskoj oznaci, prava mađarska palinka destiliše se isključivo od 100% domaćeg voća — kajsije, šljive ili višnje — dajući kristalno čistu aromu voćnjaka.","primaryLinkLabel":"Istraži destileriju i vinariju Panonhalma"},"es":{"productName":"Botánicos de la Abadía de Pannonhalma y Pálinka de Fruta (IGP)","originPlace":"Colina de Pannonhalma y Huertos de Transdanubia","originRegionLabel":"Győr, Pannonhalma y Sopron","editorialLead":"Destilaciones benedictinas milenarias de lavanda y pálinka húngara 100 % pura de fruta (IGP UE), sin azúcar añadido.","editorialStory":"Durante más de mil años los monjes benedictinos de Pannonhalma han cultivado lavanda, hierbas medicinales y viñedos. Según la normativa IGP, la auténtica pálinka se destila exclusivamente con fruta húngara 100 % natural, ofreciendo aromas nítidos de albaricoque, ciruela y guinda.","primaryLinkLabel":"Explorar la destilería y bodega de Pannonhalma"},"de":{"productName":"Pannonhalma Abtei-Kräuter & Obst-Pálinka (g.g.A.)","originPlace":"Abteihügel Pannonhalma & Obstgärten Transdanubiens","originRegionLabel":"Győr, Pannonhalma & Sopron","editorialLead":"Tausendjährige Benediktiner-Lavendelkunst und 100 % reiner ungarischer Frucht-Pálinka (EU g.g.A.) ohne Zuckerzusatz.","editorialStory":"Seit über tausend Jahren kultivieren die Benediktiner auf dem Hügel von Pannonhalma Lavendel, Heilkräuter und Wein. Echter ungarischer Pálinka darf laut EU-g.g.A.-Gesetz ausschließlich aus 100 % ungarischem Obst gebrannt werden – für glasklare Fruchtaromen.","primaryLinkLabel":"Destillerie & Weingut Pannonhalma entdecken"},"ru":{"productName":"Ботаника аббатства Паннонхальма и фруктовая палинка (PGI)","originPlace":"Холм Паннонхальма и сады Задунавья","originRegionLabel":"Дьёр, Паннонхальма и Шопрон","editorialLead":"Тысячелетние традиции лаванды бенедиктинского аббатства и 100% натуральная фруктовая палинка (EU PGI) без сахара.","editorialStory":"Более тысячи лет монахи-бенедиктинцы в Паннонхальме выращивают лекарственные травы, лаванду и виноградники. По строгому закону EU PGI настоящая палинка перегоняется исключительно из 100% венгерских фруктов, сохраняя чистый аромат абрикоса, сливы и вишни.","primaryLinkLabel":"Открыть лавандовую дистиллерию и винодельню Паннонхальмы"},"zh":{"productName":"潘诺恩哈尔马修道院草本与纯果帕林卡（EU PGI）","originPlace":"潘诺恩哈尔马修道院山丘与果园","originRegionLabel":"杰尔、潘诺恩哈尔马与肖普朗","editorialLead":"千年本笃会薰衣草蒸馏传统与 100% 匈牙利纯果蒸馏帕林卡（EU PGI），绝不添加蔗糖。","editorialStory":"一千多年来，潘诺恩哈尔马山丘上的本笃会修士精心培育薰衣草、药草与葡萄园。依据欧盟 PGI 法规，正宗匈牙利帕林卡必须由 100% 本土水果纯酿蒸馏，呈现出清冽纯净的杏子、李子与酸樱桃果香。","primaryLinkLabel":"探索潘诺恩哈尔马修道院蒸馏工坊与酒庄"}}'::jsonb,
    '/media/made-in-hungary/pannonhalma_palinka_botanicals.jpg',
    'Crystalline Hungarian fruit palinka in a slender tulip glass beside fresh purple Pannonhalma lavender bundles, amber botanical essential oil vial, and orchard apricots on stone',
    '[{"id":"tg-hu-palinka-liquids","kind":"liquids_carry_on","verifiedSource":"EU & ICAO aviation liquid & spirit regulations","text":{"en":"Small lavender essential-oil vials under 100 ml fit in cabin liquid bags; Pálinka bottles over 100 ml must travel sealed in checked luggage. Verify destination spirit limits when flying outside the EU.","sr":"Bočice etarskog ulja lavande do 100 ml mogu u ručni prtljag; boce palinke preko 100 ml moraju u predati prtljag. Za putovanja van EU proverite dozvoljenu količinu jakih pića.","es":"Los frascos de aceite esencial de lavanda menores de 100 ml caben en el equipaje de mano; las botellas de pálinka de más de 100 ml deben facturarse.","de":"Kleine Lavendelöl-Fläschchen unter 100 ml passen ins Handgepäck; Pálinka-Flaschen über 100 ml gehören gut verpackt ins Aufgabegepäck.","ru":"Флаконы лавандового масла до 100 мл допускаются в ручную кладь; бутылки палинки свыше 100 мл сдаются в багаж. Для стран вне ЕС проверьте норму крепкого алкоголя.","zh":"100 毫升以下薰衣草精油可装入透明袋随身携带；超过 100 毫升的帕林卡烈酒须密封托运，出境欧盟请核对目的地免税烈酒额度。"}}]'::jsonb,
    40,
    (SELECT id FROM public.recommendations WHERE source_id = 'hu-gyor-03' AND country_code = 'HU' LIMIT 1),
    TRUE,
    'published'
  )
ON CONFLICT (slug) DO UPDATE SET
  country_code = EXCLUDED.country_code,
  product_name_en = EXCLUDED.product_name_en,
  editorial_lead_en = EXCLUDED.editorial_lead_en,
  editorial_story_en = EXCLUDED.editorial_story_en,
  translations = EXCLUDED.translations,
  hero_image_path = COALESCE(NULLIF(public.made_in_serbia_products.hero_image_path, ''), EXCLUDED.hero_image_path),
  hero_alt_en = EXCLUDED.hero_alt_en,
  travel_guidance = EXCLUDED.travel_guidance,
  planner_stop_duration_mins = EXCLUDED.planner_stop_duration_mins,
  primary_recommendation_id = COALESCE(EXCLUDED.primary_recommendation_id, public.made_in_serbia_products.primary_recommendation_id),
  regional_signature = EXCLUDED.regional_signature,
  updated_at = NOW();

-- 5. Bidirectional cross-links to Hungary recommendations (20 links total, 4 per product, idempotent)
INSERT INTO public.made_in_serbia_product_recommendations (product_id, recommendation_id, is_primary, display_order)
SELECT
  p.id,
  r.id,
  (r.source_id = 'hu-tokaj-01'),
  CASE r.source_id
    WHEN 'hu-tokaj-01' THEN 0
    WHEN 'hu-tokaj-04' THEN 1
    WHEN 'hu-tokaj-05' THEN 2
    WHEN 'hu-tokaj-02' THEN 3
    ELSE 20
  END
FROM public.made_in_serbia_products p
JOIN public.recommendations r ON r.source_id IN ('hu-tokaj-01', 'hu-tokaj-04', 'hu-tokaj-05', 'hu-tokaj-02') AND r.country_code = 'HU'
WHERE p.slug = 'mih-tokaji-aszu'
ON CONFLICT (product_id, recommendation_id) DO NOTHING;

INSERT INTO public.made_in_serbia_product_recommendations (product_id, recommendation_id, is_primary, display_order)
SELECT
  p.id,
  r.id,
  (r.source_id = 'hu-pecs-02'),
  CASE r.source_id
    WHEN 'hu-pecs-02' THEN 0
    WHEN 'hu-pecs-01' THEN 1
    WHEN 'hu-balaton-05' THEN 2
    WHEN 'hu-budapest-01' THEN 3
    ELSE 20
  END
FROM public.made_in_serbia_products p
JOIN public.recommendations r ON r.source_id IN ('hu-pecs-02', 'hu-pecs-01', 'hu-balaton-05', 'hu-budapest-01') AND r.country_code = 'HU'
WHERE p.slug = 'mih-herend-zsolnay-porcelain'
ON CONFLICT (product_id, recommendation_id) DO NOTHING;

INSERT INTO public.made_in_serbia_product_recommendations (product_id, recommendation_id, is_primary, display_order)
SELECT
  p.id,
  r.id,
  (r.source_id = 'hu-budapest-04'),
  CASE r.source_id
    WHEN 'hu-budapest-04' THEN 0
    WHEN 'hu-eger-05' THEN 1
    WHEN 'hu-eger-02' THEN 2
    WHEN 'hu-eger-01' THEN 3
    ELSE 20
  END
FROM public.made_in_serbia_products p
JOIN public.recommendations r ON r.source_id IN ('hu-budapest-04', 'hu-eger-05', 'hu-eger-02', 'hu-eger-01') AND r.country_code = 'HU'
WHERE p.slug = 'mih-szeged-kalocsa-paprika'
ON CONFLICT (product_id, recommendation_id) DO NOTHING;

INSERT INTO public.made_in_serbia_product_recommendations (product_id, recommendation_id, is_primary, display_order)
SELECT
  p.id,
  r.id,
  (r.source_id = 'hu-eger-05'),
  CASE r.source_id
    WHEN 'hu-eger-05' THEN 0
    WHEN 'hu-budapest-04' THEN 1
    WHEN 'hu-budapest-01' THEN 2
    WHEN 'hu-eger-01' THEN 3
    ELSE 20
  END
FROM public.made_in_serbia_products p
JOIN public.recommendations r ON r.source_id IN ('hu-eger-05', 'hu-budapest-04', 'hu-budapest-01', 'hu-eger-01') AND r.country_code = 'HU'
WHERE p.slug = 'mih-matyo-kalocsa-embroidery'
ON CONFLICT (product_id, recommendation_id) DO NOTHING;

INSERT INTO public.made_in_serbia_product_recommendations (product_id, recommendation_id, is_primary, display_order)
SELECT
  p.id,
  r.id,
  (r.source_id = 'hu-gyor-03'),
  CASE r.source_id
    WHEN 'hu-gyor-03' THEN 0
    WHEN 'hu-gyor-01' THEN 1
    WHEN 'hu-balaton-01' THEN 2
    WHEN 'hu-balaton-03' THEN 3
    ELSE 20
  END
FROM public.made_in_serbia_products p
JOIN public.recommendations r ON r.source_id IN ('hu-gyor-03', 'hu-gyor-01', 'hu-balaton-01', 'hu-balaton-03') AND r.country_code = 'HU'
WHERE p.slug = 'mih-pannonhalma-lavender-palinka'
ON CONFLICT (product_id, recommendation_id) DO NOTHING;

COMMIT;
